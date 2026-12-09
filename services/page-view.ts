import "server-only";
import { SYSTEM_PAGES } from "@/lib/content/page-defaults";
import { normaliseSection } from "@/lib/content/sections";
import { resolveHref, type LinkTokenSettings } from "@/lib/content/links";
import { sectionFromInput } from "@/services/cms-pages";
import type { PublicSettings } from "@/services/settings";
import type { CmsPage, CmsSection, ImageRef } from "@/types";

export interface PageView {
  eyebrow: string | null;
  heading: string;
  body: string | null;
  cta: { label: string; href: string } | null;
  secondaryCta: { label: string; href: string } | null;
  heroImage: ImageRef | null;
  sections: CmsSection[];
  /** True when the sections come from a published (or previewed) CMS page. */
  fromCms: boolean;
}

/** Built-in default sections for a system page, ready to render. */
export function defaultSections(slug: string): CmsSection[] {
  return (SYSTEM_PAGES[slug]?.sections ?? []).map((d, i) => sectionFromInput(normaliseSection(d), `default-${slug}-${i}`));
}

/**
 * Combines published CMS content with a page's built-in defaults: empty CMS
 * fields keep the default hero text, and a page without visible CMS sections
 * shows its default sections.
 */
export function pageView(slug: string, cms: CmsPage | null, settings: LinkTokenSettings | Pick<PublicSettings, "internshipsUrl">): PageView {
  const def = SYSTEM_PAGES[slug];
  // A button set in the CMS replaces the built-in one; giving only one half of it clears the default.
  const button = (label: string | null | undefined, href: string | null | undefined, defLabel?: string, defHref?: string) => {
    const l = label ?? (href ? null : defLabel) ?? null;
    const h = resolveHref(href ?? (label ? null : defHref) ?? null, settings);
    return l && h ? { label: l, href: h } : null;
  };
  return {
    eyebrow: cms?.heroEyebrow ?? (def?.eyebrow || null),
    heading: cms?.heroHeading ?? def?.hero.heading ?? cms?.title ?? "",
    body: cms?.heroBody ?? (def?.hero.body || null),
    cta: button(cms?.heroCtaLabel, cms?.heroCtaHref, def?.hero.ctaLabel, def?.hero.ctaHref),
    secondaryCta: button(cms?.heroSecondaryLabel, cms?.heroSecondaryHref, def?.hero.secondaryLabel, def?.hero.secondaryHref),
    heroImage: cms?.heroImage ?? null,
    sections: cms?.sections.length ? cms.sections : defaultSections(slug),
    fromCms: Boolean(cms?.sections.length),
  };
}
