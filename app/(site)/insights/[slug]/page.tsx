import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArticleDetailView from "@/components/ArticleDetailView";
import JsonLd from "@/components/JsonLd";
import PageSections from "@/components/sections/PageSections";
import { isoDate } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";
import { getPublishedPage } from "@/services/cms-pages";
import { getArticleBySlug } from "@/services/insights";
import { getPublicSettings } from "@/services/settings";
import { SITE } from "@/utils/constants";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const a = await getArticleBySlug((await params).slug);
  if (!a) return { title: "Article not found" };
  return pageMetadata({ title: a.seoTitle ?? a.title, description: a.seoDescription ?? a.excerpt, path: `/insights/${a.slug}`, type: "article" });
}

export default async function ArticlePage({ params }: { params: Params }) {
  const a = await getArticleBySlug((await params).slug);
  if (!a) notFound();
  const [shared, settings] = await Promise.all([getPublishedPage("insight-detail"), getPublicSettings()]);
  return (
    <>
    <article>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: a.title,
          description: a.excerpt,
          author: { "@type": "Person", name: a.author },
          publisher: { "@type": "Organization", name: SITE.name },
          datePublished: isoDate(a.publishedAt),
          dateModified: isoDate(a.updatedAt),
          mainEntityOfPage: `${SITE.url}/insights/${a.slug}`,
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${SITE.url}/` },
            { "@type": "ListItem", position: 2, name: "Insights", item: `${SITE.url}/insights` },
            { "@type": "ListItem", position: 3, name: a.title },
          ],
        }}
      />
      <ArticleDetailView a={a} />
    </article>
    {shared && shared.sections.length > 0 && <PageSections sections={shared.sections} settings={settings} offset={1} />}
    </>
  );
}
