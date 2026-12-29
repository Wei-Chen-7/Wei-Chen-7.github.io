import TextLink from "./TextLink";
import type { Link } from "@/lib/content";

/** The dark opening of a work page or the essay. */
export default function PageHead({
  title,
  who,
  lede,
  links = [],
  children,
}: {
  title: string;
  who: string;
  lede: React.ReactNode;
  links?: Link[];
  /** The figure the page is about. */
  children?: React.ReactNode;
}) {
  return (
    <div className="stage page-head">
      <div className="wrap">
        <h1>{title}</h1>
        <p className="lede">{lede}</p>
        <p className="who">{who}</p>
        {links.length > 0 && (
          <p className="links">
            {links.map((l) => (
              <TextLink key={l.href} href={l.href}>
                {l.label}
              </TextLink>
            ))}
          </p>
        )}
        {children && <div className="page-figure">{children}</div>}
      </div>
    </div>
  );
}
