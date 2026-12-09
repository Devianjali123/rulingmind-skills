import type { MetadataRoute } from "next";
import { getLiveCourseSlugs } from "@/services/catalogue";
import { getLiveCustomPages } from "@/services/cms-pages";
import { getLiveArticleSlugs } from "@/services/insights";
import { SITE } from "@/utils/constants";

const STATIC_ROUTES = [
  "/",
  "/courses",
  "/corporate-training",
  "/college-partnerships",
  "/projects-workshops",
  "/about",
  "/insights",
  "/contact",
  "/privacy",
  "/privacy/requests",
  "/terms",
];

export const dynamic = "force-dynamic";

/** /sitemap.xml — static routes plus every live course, article and custom page. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = SITE.url.replace(/\/$/, "");
  const entries: MetadataRoute.Sitemap = STATIC_ROUTES.map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly", priority: p === "/" ? 1 : 0.7 }));
  try {
    const [courses, articles, pages] = await Promise.all([getLiveCourseSlugs(), getLiveArticleSlugs(), getLiveCustomPages()]);
    for (const c of courses) entries.push({ url: `${base}/courses/${c.slug}`, lastModified: c.updated_at, changeFrequency: "weekly", priority: 0.8 });
    for (const p of pages) entries.push({ url: `${base}/${p.slug}`, lastModified: p.updated_at, changeFrequency: "monthly", priority: 0.6 });
    for (const a of articles) entries.push({ url: `${base}/insights/${a.slug}`, lastModified: a.updated_at, changeFrequency: "monthly", priority: 0.6 });
  } catch {
    // Database unavailable: return the static routes only.
  }
  return entries;
}
