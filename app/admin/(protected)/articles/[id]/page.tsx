import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/ui";
import ArticleEditor from "@/components/admin/editors/ArticleEditor";
import { editorProps } from "@/components/admin/editors/meta";
import { FormMessage } from "@/components/admin/fields";
import { requireAdminPage } from "@/lib/auth/guard";
import { getEntity } from "@/services/content-store";
import { articleEditorOptions } from "../options";

export const metadata: Metadata = { title: "Edit insight" };

export default async function EditArticlePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const session = await requireAdminPage("content.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const record = await getEntity("article", id);
  if (!record) notFound();
  const { meta, initial } = editorProps(record, session);
  return (
    <>
      <PageHeader title={String(record.data.title)} back={{ href: "/admin/articles", label: "Insights" }} />
      {(await searchParams).created && (
        <div className="mb-4">
          <FormMessage kind="success">Draft created. Submit it for review when it is ready.</FormMessage>
        </div>
      )}
      <ArticleEditor key={record.updatedAt.toString()} meta={meta} initial={initial!} {...await articleEditorOptions()} />
    </>
  );
}
