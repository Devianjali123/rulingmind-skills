import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Hero from "@/components/Hero";
import PreviewBanner from "@/components/PreviewBanner";
import PageSections from "@/components/sections/PageSections";
import { iconFor } from "@/components/sections/icons";
import PageHero from "@/components/ui/PageHero";
import { requireAdminPage } from "@/lib/auth/guard";
import { SYSTEM_PAGES } from "@/lib/content/page-defaults";
import { resolveHref } from "@/lib/content/links";
import { getPreviewPage } from "@/services/cms-pages";
import { pageView } from "@/services/page-view";
import { getPublicSettings } from "@/services/settings";
import { SITE } from "@/utils/constants";

export const metadata: Metadata = { title: "Page preview", robots: { index: false, follow: false } };

/**
 * Admin-only preview of a page's latest saved content (or the changes waiting
 * for approval on a live page), rendered with the real site design.
 */
export default async function PagePreview({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage("content.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const [found, settings] = await Promise.all([getPreviewPage(id), getPublicSettings()]);
  if (!found) notFound();
  const { page, source, status } = found;
  const def = page.kind === "system" ? SYSTEM_PAGES[page.slug] : undefined;
  const v = page.kind === "system" ? pageView(page.slug, page, settings) : null;
  const sections = v ? v.sections : page.sections;
  const customCta = resolveHref(page.heroCtaHref, settings);
  const customSecondary = resolveHref(page.heroSecondaryHref, settings);

  return (
    <>
      <PreviewBanner source={source} status={status} editorHref={`/admin/pages/${id}`}>
        {v && !v.fromCms && " This page has no sections of its own, so its built-in sections are shown."}
      </PreviewBanner>

      {page.slug === "home" && page.kind === "system" && v ? (
        <Hero eyebrow={v.eyebrow} heading={v.heading} body={v.body ?? SITE.description} primaryCta={v.cta} secondaryCta={v.secondaryCta} image={v.heroImage} />
      ) : (
        <PageHero
          breadcrumbs={[{ label: def?.label ?? page.title }]}
          eyebrow={(v ? v.eyebrow : page.heroEyebrow) ?? undefined}
          image={page.heroImage}
          secondaryCta={v ? v.secondaryCta : page.heroSecondaryLabel && customSecondary ? { label: page.heroSecondaryLabel, href: customSecondary } : null}
          icon={iconFor(def?.icon ?? "file-text")}
          title={v?.heading || page.heroHeading || page.title}
          lede={v ? v.body : page.heroBody}
          cta={v ? v.cta : page.heroCtaLabel && customCta ? { label: page.heroCtaLabel, href: customCta } : null}
        />
      )}

      {def?.fixed && (
        <div className="container-page py-8">
          <p className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">Fixed part of this page (not edited here): {def.fixed}</p>
        </div>
      )}
      <PageSections sections={sections} settings={settings} />
    </>
  );
}
