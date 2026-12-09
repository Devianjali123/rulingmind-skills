import type { Metadata } from "next";
import ContentList from "@/components/admin/ContentList";
import { can, requireAdminPage } from "@/lib/auth/guard";

export const metadata: Metadata = { title: "Insights" };

export default async function AdminArticlesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireAdminPage("content.view");
  return (
    <ContentList
      type="article"
      title="Insights"
      description="Articles and guides for the Insights section."
      basePath="/admin/articles"
      searchParams={await searchParams}
      canCreate={can(session, "content.edit")}
      publicPath={(s) => `/insights/${s}`}
    />
  );
}
