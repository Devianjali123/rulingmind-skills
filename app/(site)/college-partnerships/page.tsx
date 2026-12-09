import { GraduationCap } from "lucide-react";
import type { Metadata } from "next";
import PageSections from "@/components/sections/PageSections";
import PageHero from "@/components/ui/PageHero";
import { pageMetadata } from "@/lib/seo";
import { getPublishedPage } from "@/services/cms-pages";
import { pageView } from "@/services/page-view";
import { getPublicSettings } from "@/services/settings";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublishedPage("college-partnerships");
  return pageMetadata({
    title: page?.seoTitle ?? "College Partnerships",
    description:
      page?.seoDescription ??
      "Workshops, guided final-year projects and technology learning programmes for colleges and universities. Start a college partnership enquiry.",
    path: "/college-partnerships",
  });
}

export default async function CollegePartnershipsPage() {
  const [cms, settings] = await Promise.all([getPublishedPage("college-partnerships"), getPublicSettings()]);
  const v = pageView("college-partnerships", cms, settings);
  return (
    <>
      <PageHero breadcrumbs={[{ label: "For Colleges" }]} eyebrow={v.eyebrow ?? undefined} icon={GraduationCap} title={v.heading} lede={v.body} cta={v.cta} secondaryCta={v.secondaryCta} image={v.heroImage} />
      <PageSections sections={v.sections} settings={settings} />
    </>
  );
}
