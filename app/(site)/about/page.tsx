import { Compass } from "lucide-react";
import type { Metadata } from "next";
import PageSections from "@/components/sections/PageSections";
import PageHero from "@/components/ui/PageHero";
import { pageMetadata } from "@/lib/seo";
import { getPublishedPage } from "@/services/cms-pages";
import { pageView } from "@/services/page-view";
import { getPublicSettings } from "@/services/settings";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublishedPage("about");
  return pageMetadata({
    title: page?.seoTitle ?? "About Skills",
    description: page?.seoDescription ?? "RULINGMIND Skills helps learners and organisations build practical capabilities for changing technology and business needs.",
    path: "/about",
  });
}

export default async function AboutPage() {
  const [cms, settings] = await Promise.all([getPublishedPage("about"), getPublicSettings()]);
  const v = pageView("about", cms, settings);
  return (
    <>
      <PageHero breadcrumbs={[{ label: "About" }]} eyebrow={v.eyebrow ?? undefined} icon={Compass} title={v.heading} lede={v.body} cta={v.cta} secondaryCta={v.secondaryCta} image={v.heroImage} />
      <PageSections sections={v.sections} settings={settings} />
    </>
  );
}
