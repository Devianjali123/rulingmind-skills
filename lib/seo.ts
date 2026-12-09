import type { Metadata } from "next";
import { SITE } from "@/utils/constants";

const OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: `${SITE.name}: ${SITE.tagline}` };

/** Unique title/description, canonical URL and Open Graph for a page. */
export function pageMetadata({
  title,
  description,
  path,
  canonical,
  type = "website",
  noindex = false,
}: {
  title: string;
  description?: string | null;
  path: string;
  canonical?: string | null;
  type?: "website" | "article";
  noindex?: boolean;
}): Metadata {
  const desc = description ?? SITE.description;
  return {
    title,
    description: desc,
    alternates: { canonical: canonical || path },
    // Page-level openGraph replaces the inherited one, so the shared image is set explicitly.
    openGraph: { title, description: desc, url: path, siteName: SITE.name, type, locale: "en_IN", images: [OG_IMAGE] },
    twitter: { title, description: desc, images: [OG_IMAGE.url] },
    robots: noindex ? { index: false, follow: false } : undefined,
  };
}
