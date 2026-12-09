import type { Metadata } from "next";
import ContentList from "@/components/admin/ContentList";
import { requireAdminPage } from "@/lib/auth/guard";

export const metadata: Metadata = { title: "Pages" };

export default async function AdminPagesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdminPage("content.view");
  return (
    <ContentList
      type="page"
      title="Pages"
      description="Hero text, sections and SEO for every website page, plus your own custom pages. A built-in page shows its default content until a version is published here."
      basePath="/admin/pages"
      searchParams={await searchParams}
      canCreate
      publicPath={(s) => (s === "home" ? "/" : s === "course-detail" ? "/courses" : s === "insight-detail" ? "/insights" : `/${s}`)}
    />
  );
}
