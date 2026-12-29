import type { Metadata } from "next";
import DriftCanvas from "@/components/DriftCanvas";
import GridTrades from "@/components/GridTrades";
import GroverDots from "@/components/GroverDots";
import Lab from "@/components/Lab";
import LoopHero from "@/components/LoopHero";
import MapPlate from "@/components/MapPlate";
import OscillatorLadder from "@/components/OscillatorLadder";
import PlaneMoves from "@/components/PlaneMoves";
import PriceCurve from "@/components/PriceCurve";
import TextLink from "@/components/TextLink";
import TwoAnswers from "@/components/TwoAnswers";
import { TurnMultiplier } from "@/components/UnitsExplorer";
import { built, builtToo, code, education, experience, identity, papers, routes, type Built, type Line, type Paper } from "@/lib/content";
import { WAYS } from "@/lib/fillings";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  return (
    <>
      <LoopHero>
        <h1>Wei Chen</h1>
        <p className="tag">The math under the machine</p>
        <a className="pill" href={`mailto:${identity.email}`}>
          {identity.status}
        </a>
      </LoopHero>

      <section className="wrap statement" aria-label="About me">
        <p>
          I study physics and mathematics at Wabash College, then computer science at Columbia.{" "}
          <span>
            I&nbsp;do research in NMR physics, generative models and number theory, and I&rsquo;m aiming at quantum
            computing.
          </span>
        </p>
      </section>

      <section className="wrap works" id="work" aria-labelledby="work-title">
        <h2 id="work-title">Work</h2>

        <article className="tile pad work lead">
          <div className="work-head">
            <h3>Reading molecules at zero field</h3>
            <div>
              <p>
                Take the magnet away and a small molecule&rsquo;s NMR spectrum shrinks to a few lines, set by how its
                nuclei pull on each other. I train neural networks to read one such spectrum and return every answer
                that fits it, with the odds of each.
              </p>
              <p className="who">A follow-up to my summer in Dmitry Budker&rsquo;s group, <span className="whole">Helmholtz-Institut Mainz</span></p>
              <p className="links">
                <TextLink href={routes.nmr}>How it works</TextLink>
                <TextLink href={code.nmr} about="for the zero-field NMR project">
                  Code
                </TextLink>
              </p>
            </div>
          </div>
          <figure>
            <TwoAnswers />
            <figcaption className="caption">
              The direction of the field left inside the shield, read from one simulated spectrum of formic acid. The
              true angle is 55°, but 125° gives exactly the same spectrum. The network says so. A standard fit, run
              here from any first guess you give it, walks to only one of them. The grey dots are its steps, and its
              small error bar gives no hint of the other answer.
            </figcaption>
          </figure>
        </article>

        <article className="tile work live">
          <div className="work-head pad">
            <h3>Generating samples in one step</h3>
            <p>
              Diffusion models run a network dozens or hundreds of times to make one picture. Drifting models learn to
              do it in one pass, by following a field that pulls points towards the data and pushes them off each other.
              This is that field, live. Draw anything, and the points learn it as you go.
            </p>
            <p className="who">Polymath Jr. program, with Ricardo Baptista, University of Toronto</p>
            <p className="links">
              <TextLink href={routes.drifting}>What I tried</TextLink>
              <TextLink href={code.drifting} about="for the drifting models project">
                Notebook
              </TextLink>
            </p>
          </div>
          <DriftCanvas />
        </article>

        <article className="tile pad work">
          <div className="work-head">
            <h3>Loops and trees of a power map</h3>
            <p>
              The ring at the top of this page has a theorem behind it. Among the numbers that share no factor with{" "}
              <var>m</var>, every one on a loop carries the same tree, and swapping the multiplier <var>k</var> for
              another of them cannot alter it. All <var>k</var> can do is rejoin the loops.
            </p>
            <p className="who">Number theory, under review at INTEGERS</p>
            <p className="links">
              <TextLink href={routes.powerMaps}>The results</TextLink>
              <TextLink href={code.powerMaps} about="for the power maps paper">
                Code
              </TextLink>
            </p>
          </div>
          <figure>
            <TurnMultiplier small />
          </figure>
        </article>
      </section>

      <section className="stage sims" id="simulations" aria-labelledby="sims-title">
        <div className="wrap section-head">
          <h2 id="sims-title">Simulations</h2>
          <p className="lede">
            When I want to understand something, I write it from scratch and watch it run. Here are nine of those
            programs, moved into your browser. Nothing is recorded: take hold of a picture and it answers.
          </p>
        </div>
        <Lab />
      </section>

      <section className="wrap block" id="papers" aria-labelledby="papers-title">
        <h2 id="papers-title">Papers</h2>
        <article className="paper">
          <PaperHead of={papers.digraphs} />
          <figure>
            <MapPlate />
            <figcaption className="caption">
              Every number below <var>m</var>, joined to the one it maps to. The discs are on loops, and everything else
              runs into them.{" "}
              <span className="how">
                Pick a number to follow it, or another <var>m</var> from 13 to 36.
              </span>
            </figcaption>
          </figure>
        </article>
        <article className="paper beside">
          <div>
            <PaperHead of={papers.matrices} />
            <table className="ways">
              <thead>
                <tr>
                  <th scope="col">
                    <var>n</var>
                  </th>
                  <th scope="col">
                    Ways to fill a 4 × <var>n</var> grid
                  </th>
                </tr>
              </thead>
              <tbody>
                {WAYS.map((ways, i) => (
                  <tr key={i} className={i === 3 ? "here" : undefined}>
                    <th scope="row">{i + 1}</th>
                    <td>{ways.toLocaleString("en-US")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <figure>
            <GridTrades />
            <figcaption className="caption">
              Rows, columns and diagonals all increase. Two consecutive numbers can trade places unless they touch, and
              such trades lead to all 169 grids for{" "}
              <span className="whole">
                <var>n</var> = 4
              </span>
              . Each has its dot.
            </figcaption>
          </figure>
        </article>
      </section>

      <section className="wrap block" aria-labelledby="built-title">
        <h2 id="built-title">Also built</h2>
        <div className="built">
          <article className="tile live broad">
            <BuiltHead of={built.game} />
            <PlaneMoves />
          </article>
          <article className="tile">
            <BuiltHead of={built.options} />
            <PriceCurve />
          </article>
          <article className="tile">
            <BuiltHead of={built.circuits} />
            <figure>
              <GroverDots />
              <figcaption className="caption">
                Grover&rsquo;s search, one row per round. The bigger the dot, the likelier the state. Hide the orange
                answer wherever you like. Four times as many states take only twice as many rounds.
              </figcaption>
            </figure>
          </article>
          <article className="tile live broad">
            <BuiltHead of={built.study} />
            <figure>
              <OscillatorLadder />
              <figcaption className="caption">
                The first seven states of a harmonic oscillator, one quantum of energy apart. Pull the orange wave
                aside and let go: it swings as a mix of them all, each lit up by its share.
              </figcaption>
            </figure>
          </article>
          {builtToo.map((b, i) => (
            <article key={b.title} className={i % 2 ? "plain broad" : "plain"}>
              <BuiltHead of={b} />
            </article>
          ))}
        </div>
      </section>

      <section className="wrap block" id="background" aria-labelledby="background-title">
        <h2 id="background-title">Background</h2>
        <p className="bio">
          I&rsquo;ve studied and worked in China, Ireland, South Korea, Germany and the US, and I speak Chinese, Cantonese
          and English.{" "}
          <span>
            I sing second bass in the Wabash Glee Club. Over spring break we sang our way through New York City, the
            best trip I&rsquo;ve taken in school.
          </span>
        </p>
        <Record title="Education" lines={education} />
        <Record title="Experience" lines={experience} />
      </section>
    </>
  );
}

function PaperHead({ of: { title, status, body, links } }: { of: Paper }) {
  return (
    <div className="paper-head">
      <h3 dangerouslySetInnerHTML={{ __html: title }} />
      <div>
        <p className="who">{status}</p>
        <p dangerouslySetInnerHTML={{ __html: body }} />
        <p className="links">
          {links.map((l) => (
            <TextLink key={l.href} href={l.href}>
              {l.label}
            </TextLink>
          ))}
        </p>
      </div>
    </div>
  );
}

function BuiltHead({ of: { title, body, links } }: { of: Built }) {
  return (
    <div className="built-head">
      <h3>{title}</h3>
      <p>{body}</p>
      {links.length > 0 && (
        <p className="links">
          {links.map((l) => (
            <TextLink key={l.href} href={l.href} about={title}>
              {l.label}
            </TextLink>
          ))}
        </p>
      )}
    </div>
  );
}

function Record({ title, lines }: { title: string; lines: Line[] }) {
  return (
    <div className="record">
      <h3>{title}</h3>
      <ul>
        {lines.map((l) => (
          <li key={l.what + l.when}>
            <strong>{l.what}</strong>
            <span>{l.where}</span>
            <span className="when">{l.when}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
