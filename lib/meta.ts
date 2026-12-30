import type { Metadata } from "next";
import { identity } from "./content";

/** Metadata for one page: its own title, address and share card, the shared picture. */
export function pageMeta({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: `${identity.siteUrl}${path}`,
      siteName: "Wei Chen",
      locale: "en_US",
      type: "article",
      images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: SHARE_ALT }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: "/twitter-image.png", alt: SHARE_ALT }],
    },
  };
}

/** What app/opengraph-image.png shows; the .alt.txt files beside it say the same. */
export const SHARE_ALT =
  "Wei Chen. The math under the machine. The words sit inside a glowing ring of ten numbers, with trees of numbers growing out of it: squaring, mod 89.";
