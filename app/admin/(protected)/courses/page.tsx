import type { Metadata } from "next";
import ContentList from "@/components/admin/ContentList";
import { can, requireAdminPage } from "@/lib/auth/guard";

export const metadata: Metadata = { title: "Courses" };

export default async function AdminCoursesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireAdminPage("content.view");
  return (
    <ContentList
      type="course"
      title="Courses & programmes"
      description="Courses, workshops, guided projects and corporate programmes. Only published items appear on the website."
      basePath="/admin/courses"
      searchParams={await searchParams}
      canCreate={can(session, "content.edit")}
      publicPath={(s) => `/courses/${s}`}
    />
  );
}
