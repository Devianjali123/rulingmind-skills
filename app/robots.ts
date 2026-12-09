import type { MetadataRoute } from "next";
import { SITE } from "@/utils/constants";

/** /robots.txt — admin and API are never indexed. */
export default function robots(): MetadataRoute.Robots {
  const base = SITE.url.replace(/\/$/, "");
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/preview/", "/learner-login"] }],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
