import Link from "next/link";
import { LinkArrow } from "./Glyphs";

/** A link that stands on its own. Its arrow says whether it leaves the site. */
export default function TextLink({
  href,
  children,
  className = "more",
  about,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  /** Extra words for screen readers when the label alone is vague ("Code"). */
  about?: string;
}) {
  const out = /^https?:/.test(href);
  const body = (
    <>
      <span>
        {children}
        {about && <span className="sr-only"> {about}</span>}
      </span>
      <LinkArrow out={out} />
    </>
  );
  return out ? (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer">
      {body}
    </a>
  ) : (
    <Link href={href} className={className}>
      {body}
    </Link>
  );
}
