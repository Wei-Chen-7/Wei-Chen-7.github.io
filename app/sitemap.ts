import type { MetadataRoute } from "next";
import { identity } from "@/lib/content";

// Built into out/sitemap.xml by the static export. One page, so one entry.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${identity.siteUrl}/`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 1,
    },
  ];
}
