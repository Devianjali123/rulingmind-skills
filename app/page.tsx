import type { Metadata } from "next";
import Hero from "@/components/Hero";
import JsonLd from "@/components/JsonLd";
import SiteShell from "@/components/SiteShell";
import PageSections from "@/components/sections/PageSections";
import { pageMetadata } from "@/lib/seo";
import { getPublishedPage } from "@/services/cms-pages";
import { pageView } from "@/services/page-view";
import { getPublicSettings } from "@/services/settings";
import { SITE } from "@/utils/constants";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublishedPage("home");
  return {
    ...pageMetadata({ title: page?.seoTitle ?? `${SITE.name} | Build practical skills for the work ahead`, description: page?.seoDescription, path: "/" }),
    title: { absolute: page?.seoTitle ?? `${SITE.name} | Build practical skills for the work ahead` },
  };
}

export default async function HomePage() {
  const [cms, settings] = await Promise.all([getPublishedPage("home"), getPublicSettings()]);
  const v = pageView("home", cms, settings);

  return (
    <SiteShell>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "EducationalOrganization",
          name: SITE.name,
          url: SITE.url,
          slogan: SITE.tagline,
          parentOrganization: { "@type": "Organization", name: settings.legalEntityName ?? SITE.masterBrand },
          ...(settings.social.length ? { sameAs: settings.social.map((s) => s.href) } : {}),
        }}
      />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebSite", name: SITE.name, url: SITE.url }} />
      <Hero eyebrow={v.eyebrow} heading={v.heading} body={v.body ?? SITE.description} primaryCta={v.cta} secondaryCta={v.secondaryCta} image={v.heroImage} />
      <PageSections sections={v.sections} settings={settings} />
    </SiteShell>
  );
}
