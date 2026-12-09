import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArticleDetailView from "@/components/ArticleDetailView";
import PreviewBanner from "@/components/PreviewBanner";
import PageSections from "@/components/sections/PageSections";
import { requireAdminPage } from "@/lib/auth/guard";
import { getPublishedPage } from "@/services/cms-pages";
import { getArticlePreview } from "@/services/content-preview";
import { getPublicSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Article preview", robots: { index: false, follow: false } };

/** Admin-only preview of an article's latest saved content (or its changes waiting for approval), in the real page design. */
export default async function ArticlePreview({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage("content.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const [found, shared, settings] = await Promise.all([getArticlePreview(id), getPublishedPage("insight-detail"), getPublicSettings()]);
  if (!found) notFound();
  return (
    <>
      <PreviewBanner source={found.source} status={found.status} editorHref={`/admin/articles/${id}`}>
        {" "}Public address once published: /insights/{found.article.slug}. Related articles appear on the live page.
      </PreviewBanner>
      <article>
        <ArticleDetailView a={found.article} />
      </article>
      {shared && shared.sections.length > 0 && <PageSections sections={shared.sections} settings={settings} offset={1} />}
    </>
  );
}
