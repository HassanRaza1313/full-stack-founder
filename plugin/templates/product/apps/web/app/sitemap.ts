import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

// Every public page, for search engines. Add a page here when it should be found in search.
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["/", "/help", "/changelog", "/privacy", "/terms"];
  return pages.map((path) => ({ url: new URL(path, site.url).href, lastModified: new Date() }));
}
