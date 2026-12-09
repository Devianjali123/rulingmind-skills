import { FileText } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PageSections from "@/components/sections/PageSections";
import PageHero from "@/components/ui/PageHero";
import { resolveHref } from "@/lib/content/links";
import { plainText } from "@/lib/content/rich-text";
import { pageMetadata } from "@/lib/seo";
import { getPublishedCustomPage } from "@/services/cms-pages";
import { getPublicSettings } from "@/services/settings";

type Params = Promise<{ slug: string }>;

/** Editor-created pages (Admin → Pages → New page). Only published pages are served; anything else is a 404. */
const load = async (slug: string) => (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 120 ? getPublishedCustomPage(slug) : null);

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const page = await load((await params).slug);
  if (!page) return { title: "Page not found" };
  return pageMetadata({
    title: page.seoTitle ?? page.heroHeading ?? page.title,
    description: page.seoDescription ?? plainText(page.heroBody ?? "", 160) ?? undefined,
    path: `/${page.slug}`,
  });
}

export default async function CustomPage({ params }: { params: Params }) {
  const page = await load((await params).slug);
  if (!page) notFound();
  const settings = await getPublicSettings();
  const ctaHref = resolveHref(page.heroCtaHref, settings);
  const secondaryHref = resolveHref(page.heroSecondaryHref, settings);
  return (
    <>
      <PageHero
        breadcrumbs={[{ label: page.title }]}
        eyebrow={page.heroEyebrow ?? undefined}
        icon={FileText}
        image={page.heroImage}
        secondaryCta={page.heroSecondaryLabel && secondaryHref ? { label: page.heroSecondaryLabel, href: secondaryHref } : null}
        title={page.heroHeading ?? page.title}
        lede={page.heroBody}
        cta={page.heroCtaLabel && ctaHref ? { label: page.heroCtaLabel, href: ctaHref } : null}
      />
      <PageSections sections={page.sections} settings={settings} />
    </>
  );
}
