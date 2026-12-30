import type { MetadataRoute } from "next";
import { identity, routes } from "@/lib/content";

// Built into out/sitemap.xml by the static export.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const built = new Date();
  return ["/", ...Object.values(routes)].map((path) => ({
    url: `${identity.siteUrl}${path}`,
    lastModified: built,
  }));
}
