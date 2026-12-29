"use client";

import { useEffect, useRef, useState } from "react";
import Segmented from "./Segmented";
import Slider from "./Slider";
import TextLink from "./TextLink";
import { asset, sims } from "@/lib/content";
import { follow } from "@/lib/hand";
import { calm, onCalm } from "@/lib/motion";
import { watch } from "@/lib/sight";
import type { Engine, Reading, Settings, Stage } from "@/lib/sims/engine";
import { controls, engines, type SimId } from "@/lib/sims/list";

const STRIDE = 12; // CSS pixels that an arrow key moves the hand
const LINGER = 1600; // for visitors who want less motion: how long the picture moves on after a touch, ms
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const starts = (id: SimId): Settings =>
  Object.fromEntries(controls[id].flatMap((c) => (c.kind === "button" ? [] : [[c.id, c.start]])));

/** One stage for all the simulations. Whatever is on it is worked out live, and can be taken hold of. */
export default function Lab() {
  const [chosen, setChosen] = useState(0);
  const [settings, setSettings] = useState<Settings[]>(() => sims.map((s) => starts(s.id)));
  const [touched, setTouched] = useState(false);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0); // goes up when the graphics card has to start over
  const box = useRef<HTMLDivElement>(null);
  const figures = useRef<HTMLDListElement>(null);
  const live = useRef({ engine: null as Engine | null, settings, touch: () => {} });
  live.current.settings = settings;

  const sim = sims[chosen];

  useEffect(() => {
    const el = box.current!;
    const sheet = document.createElement("canvas");
    const paper = document.createElement("canvas");
    const ink = sheet.getContext("2d")!;
    let gl: WebGL2RenderingContext | null = null;
    let engine: Engine | null = null;
    let gone = false;
    let seen = false;
    let frame = 0;
    let last = 0;
    let told = 0;
    let touchedAt = 0;
    let acted = false; // has the visitor done anything to it?

    const stage: Stage = {
      width: 0,
      height: 0,
      ratio: 1,
      calm: calm(),
      ink,
      turn: (name, value) => setSettings((all) => all.map((s, i) => (i === chosen ? { ...s, [name]: value } : s))),
      gl() {
        gl ??= paper.getContext("webgl2", { alpha: false, antialias: false, depth: false });
        if (!gl?.getExtension("EXT_color_buffer_float")) throw new Error("This browser cannot compute on the graphics card.");
        el.prepend(paper);
        return gl;
      },
    };
    const measure = () => {
      const [width, height, ratio] = [el.clientWidth, el.clientHeight, Math.min(2, window.devicePixelRatio || 1)];
      if (Math.min(width, height) < 40) return false; // the page is being folded away
      if (width === stage.width && height === stage.height && ratio === stage.ratio) return false;
      Object.assign(stage, { width, height, ratio });
      for (const c of [paper, sheet]) [c.width, c.height] = [Math.round(width * ratio), Math.round(height * ratio)];
      ink.setTransform(ratio, 0, 0, ratio, 0, 0);
      return true;
    };
    const tell = (all: Reading[]) =>
      [...(figures.current?.children ?? [])].forEach((row, i) => {
        const text = [all[i]?.label ?? "", all[i]?.value ?? ""];
        [...row.children].forEach((cell, j) => {
          if (cell.textContent !== text[j]) cell.textContent = text[j];
        });
      });

    const tick = (now: number) => {
      frame = 0;
      if (!engine) return;
      const ms = Math.min(40, Math.max(1, now - last));
      last = now;
      let more = false;
      try {
        more = engine.frame(ms);
      } catch (error) {
        return fail(error);
      }
      const ready = engine.ready?.() ?? true;
      if (ready || !stage.calm) el.classList.add("on");
      if (now - told > 110 || !more) {
        told = now;
        tell(engine.read());
      }
      if (stage.calm && ready && !(acted && engine.ends?.()) && now - touchedAt > LINGER) more = false;
      if (more) wake(false);
    };
    const wake = (fresh = true) => {
      if (frame || !seen || !engine) return;
      if (fresh) last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const fail = (error: unknown) => {
      console.error(error);
      setFailed(true);
    };
    const stir = (byHand: boolean) => {
      acted = byHand;
      touchedAt = performance.now();
      wake();
    };
    live.current.touch = () => stir(true);

    const resize = new ResizeObserver(() => {
      if (!engine || !measure()) return;
      engine.fit();
      wake();
    });
    const load = async () => {
      try {
        const { default: make } = await engines[sim.id]();
        if (gone) return;
        measure();
        engine = make(stage, live.current.settings[chosen]);
      } catch (error) {
        if (!gone) fail(error);
        return;
      }
      live.current.engine = engine;
      stir(false);
      resize.observe(el);
    };

    const lost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frame);
      engine = live.current.engine = null;
    };
    const back = () => setRound((r) => r + 1);
    const settle = onCalm(() => {
      stage.calm = calm();
      stir(false);
    });
    paper.addEventListener("webglcontextlost", lost);
    paper.addEventListener("webglcontextrestored", back);
    sheet.className = "lab-ink";
    el.append(sheet);
    const near = watch(
      el,
      (close) => {
        if (!close) return;
        near();
        load();
      },
      "500px"
    );
    const look = watch(el, (now) => {
      seen = now;
      if (seen) return wake();
      cancelAnimationFrame(frame);
      frame = 0;
    });

    return () => {
      gone = true;
      [near, look, settle].forEach((stop) => stop());
      cancelAnimationFrame(frame);
      resize.disconnect();
      paper.removeEventListener("webglcontextlost", lost);
      paper.removeEventListener("webglcontextrestored", back);
      engine?.dispose();
      live.current.engine = null;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      [paper, sheet].forEach((c) => c.remove());
      el.classList.remove("on");
    };
  }, [chosen, sim.id, round]);

  /* ---------- the hand: a finger, a mouse or the arrow keys ---------- */

  const hand = useRef({ down: false, at: null as [number, number] | null, idle: 0 as unknown as ReturnType<typeof setTimeout> });
  const [mark, setMark] = useState<[number, number] | null>(null);

  useEffect(() => {
    const el = box.current!;
    const now = hand.current;
    return follow(el, {
      holds: (x, y) => !!(live.current.engine?.takesStrokes?.() || live.current.engine?.grabs?.(x, y)),
      down(x, y) {
        if (!live.current.engine) return;
        [now.down, now.at] = [true, null];
        setMark(null);
        setTouched(true);
        el.dataset.hand = "closed";
        live.current.engine.press(x, y);
        live.current.touch();
      },
      move(x, y) {
        if (!now.down) return;
        live.current.engine?.drag(x, y);
        live.current.touch();
      },
      up() {
        if (!now.down) return;
        now.down = false;
        el.dataset.hand = "";
        live.current.engine?.release();
        live.current.touch();
      },
      hover(at) {
        live.current.engine?.hover?.(at);
        el.dataset.hand = at && live.current.engine?.grabs?.(...at) ? "open" : "";
        live.current.touch();
      },
    });
  }, []);

  const key = (e: React.KeyboardEvent) => {
    const { engine, touch } = live.current;
    const way = ARROWS[e.key];
    const press = e.key === " " || e.key === "Enter";
    if (!engine || (!way && !press) || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const now = hand.current;
    const { at, keys } = engine.hand();
    const from = now.at ?? at;
    const far = e.shiftKey ? 4 * STRIDE : STRIDE;
    const { width, height } = box.current!.getBoundingClientRect();
    const to: [number, number] = way
      ? [Math.min(width - 1, Math.max(1, from[0] + far * way[0])), Math.min(height - 1, Math.max(1, from[1] + far * way[1]))]
      : from;
    if (keys === "drag" || press) {
      if (!now.down) engine.press(...from);
      now.down = true;
      engine.drag(...to);
      clearTimeout(now.idle);
      now.idle = setTimeout(() => {
        now.down = false;
        live.current.engine?.release();
        live.current.touch();
      }, keys === "drag" ? 260 : 60);
    } else engine.hover?.(to);
    now.at = to;
    setMark(to);
    setTouched(true);
    touch();
  };

  /* ---------- the controls ---------- */

  const change = (id: string, value: number) => {
    setSettings((all) => all.map((s, i) => (i === chosen ? { ...s, [id]: value } : s)));
    live.current.engine?.set(id, value);
    live.current.touch();
  };
  const act = (id: string, resets = false) => {
    if (resets) setSettings((all) => all.map((s, i) => (i === chosen ? starts(sims[i].id) : s)));
    live.current.engine?.act?.(id);
    live.current.touch();
  };
  const turnTo = (i: number) => {
    if (i === chosen) return;
    setChosen(i);
    setTouched(false);
    setFailed(false);
    setMark(null);
    hand.current.at = null;
    hand.current.down = false;
    box.current!.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });
  };

  const mine = settings[chosen];

  return (
    <div className="lab">
      <div
        className="lab-stage"
        ref={box}
        tabIndex={0}
        role="application"
        aria-label={`${sim.title}, a live simulation. ${sim.alt} ${sim.keys}`}
        onKeyDown={key}
        onBlur={() => {
          setMark(null);
          hand.current.at = null;
        }}
      >
        <noscript>
          <img src={asset(`/sim/${sims[0].id}.webp`)} alt="" />
        </noscript>
        {mark && <i className="lab-hand" style={{ left: mark[0], top: mark[1] }} />}
        {failed && <img src={asset(`/sim/${sim.id}.webp`)} alt="" />}
        {failed ? (
          <p className="hint">Your browser cannot run this one live, so here is a picture of it.</p>
        ) : (
          <p className={touched ? "hint done" : "hint"} aria-hidden="true">
            {sim.hint}
          </p>
        )}
      </div>

      <div className="wrap lab-bar">
        <h3 className="lab-title">{sim.title}</h3>
        <div className="lab-text">
          {sims.map((s, i) => (
            <div className="lab-words" key={s.id} hidden={i !== chosen}>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
              <p className="links">
                {s.links.map((l) => (
                  <TextLink key={l.href} href={l.href} about={`for ${s.title}`}>
                    {l.label}
                  </TextLink>
                ))}
              </p>
            </div>
          ))}
        </div>
        <div className="lab-controls" key={sim.id}>
          {controls[sim.id].map((c) => {
            if (c.kind === "slider")
              return (
                <Slider key={c.id} name={c.label} say={c.show(mine[c.id])} min={c.min} max={c.max} step={c.step} mark={c.mark} value={mine[c.id]} onChange={(v) => change(c.id, v)}>
                  {c.label}: <b>{c.show(mine[c.id])}</b>
                </Slider>
              );
            if (c.kind === "choice")
              return <Segmented key={c.id} label={c.label} options={c.options} value={mine[c.id]} onChange={(v) => change(c.id, v)} />;
            if (c.only && mine[c.only[0]] !== c.only[1]) return null;
            return (
              <button key={c.id} type="button" className="chip" onClick={() => act(c.id, c.resets)}>
                {c.label}
              </button>
            );
          })}
        </div>
        <dl className="lab-figures" key={`${sim.id} figures`} ref={figures}>
          {[0, 1].map((i) => (
            <div key={i}>
              <dt />
              <dd />
            </div>
          ))}
        </dl>
      </div>

      <div className="lab-picks" role="group" aria-label="Simulations">
        {sims.map((s, i) => (
          <button key={s.id} type="button" aria-pressed={i === chosen} onClick={() => turnTo(i)}>
            <img src={asset(`/sim/small/${s.id}.webp`)} alt="" width={320} height={240} loading="lazy" decoding="async" />
            <span>{s.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
