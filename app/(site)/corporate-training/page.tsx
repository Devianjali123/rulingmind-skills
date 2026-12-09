import { Building2 } from "lucide-react";
import type { Metadata } from "next";
import PageSections from "@/components/sections/PageSections";
import PageHero from "@/components/ui/PageHero";
import { pageMetadata } from "@/lib/seo";
import { getPublishedPage } from "@/services/cms-pages";
import { pageView } from "@/services/page-view";
import { getPublicSettings } from "@/services/settings";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublishedPage("corporate-training");
  return pageMetadata({
    title: page?.seoTitle ?? "Training for Teams",
    description: page?.seoDescription ?? "Practical technology training for your team, shaped around your business context.",
    path: "/corporate-training",
  });
}

export default async function CorporateTrainingPage() {
  const [cms, settings] = await Promise.all([getPublishedPage("corporate-training"), getPublicSettings()]);
  const v = pageView("corporate-training", cms, settings);
  return (
    <>
      <PageHero breadcrumbs={[{ label: "For Business" }]} eyebrow={v.eyebrow ?? undefined} icon={Building2} title={v.heading} lede={v.body} cta={v.cta} secondaryCta={v.secondaryCta} image={v.heroImage} />
      <PageSections sections={v.sections} settings={settings} />
    </>
  );
}
