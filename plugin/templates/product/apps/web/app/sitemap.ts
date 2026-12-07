import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

// Every public page, for search engines. Add a page here when it should be found in search. The legal pages join once
// they're reviewed (site.legalReviewed), so a draft policy never shows up in search results.
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["/", "/help", "/changelog", ...(site.legalReviewed ? ["/privacy", "/terms"] : [])];
  return pages.map((path) => ({ url: new URL(path, site.url).href, lastModified: new Date() }));
}
