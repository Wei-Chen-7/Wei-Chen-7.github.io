import MotionToggle from "./MotionToggle";
import TextLink from "./TextLink";
import { asset, code, identity } from "@/lib/content";

/** The page ends the way it began: black, with the ring of light coming up over the edge. */
export default function SiteFooter() {
  return (
    <footer className="stage site-footer" id="contact">
      <div className="wrap">
        <h2>Write to me</h2>
        <p className="lede">
          If you have a hard problem in quantum computing, machine learning or number theory, I&rsquo;d like to hear it.
          I read my email every day, and I reply.
        </p>
        <p className="mail">
          <a href={`mailto:${identity.email}`}>{identity.email}</a>
        </p>
        <p className="links">
          {identity.cv && (
            <a className="more" href={asset(identity.cv)}>
              <span>CV (PDF)</span>
            </a>
          )}
          <TextLink href={identity.github}>GitHub</TextLink>
          <TextLink href={identity.linkedin}>LinkedIn</TextLink>
          <TextLink href={code.site}>Code for this site</TextLink>
        </p>
        <p className="small">
          <span>Wei Chen, Crawfordsville, Indiana</span>
          <MotionToggle />
        </p>
      </div>
      <div className="horizon" aria-hidden="true" />
    </footer>
  );
}
