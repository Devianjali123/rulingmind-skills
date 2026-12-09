import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/ui";
import ArticleEditor from "@/components/admin/editors/ArticleEditor";
import { emptyArticle } from "@/components/admin/editors/defaults";
import { editorProps } from "@/components/admin/editors/meta";
import { requireAdminPage } from "@/lib/auth/guard";
import { articleEditorOptions } from "../options";

export const metadata: Metadata = { title: "New insight" };

export default async function NewArticlePage() {
  const session = await requireAdminPage("content.edit");
  const { meta } = editorProps(null, session);
  return (
    <>
      <PageHeader title="New insight" back={{ href: "/admin/articles", label: "Insights" }} description="Creates a draft. Nothing is public until it is approved and published." />
      <ArticleEditor meta={meta} initial={emptyArticle()} {...await articleEditorOptions()} />
    </>
  );
}
