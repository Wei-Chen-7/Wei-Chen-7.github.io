import { Fragment } from "react";
import { asset, hero, identity } from "@/lib/content";

export default function Hero() {
  return (
    <section className="hero" id="top">
      <div className="container">
        <span className="status-pill" role="status">
          <span className="marker" aria-hidden="true">
            ◍
          </span>
          {identity.status}
        </span>

        {/* The space before each <br> keeps the words apart when phones
            hide the breaks (see .hero h1 br) and in the accessible name. */}
        <h1>
          {hero.lines.map((line, i) => (
            <Fragment key={i}>
              {i > 0 ? (
                <>
                  {" "}
                  <br />
                </>
              ) : null}
              {line}
            </Fragment>
          ))}
          <span className="red-dot">.</span>
        </h1>

        <p
          className="hero-lede"
          dangerouslySetInnerHTML={{ __html: hero.lede }}
        />

        <div className="hero-actions">
          <a className="btn" href={hero.primary.href}>
            {hero.primary.label} <span aria-hidden="true">→</span>
          </a>
          <a className="btn-ghost" href={hero.secondary.href}>
            {hero.secondary.label} <span aria-hidden="true">→</span>
          </a>
          {identity.cv ? (
            <a className="btn-ghost" href={asset(identity.cv)}>
              CV (PDF) <span aria-hidden="true">↓</span>
            </a>
          ) : null}
        </div>

        <dl className="currently">
          {hero.currently.map((item) => (
            <div className="item" key={item.key}>
              <dt className="item-key">{item.key}</dt>
              <dd className="item-val">{item.val}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
