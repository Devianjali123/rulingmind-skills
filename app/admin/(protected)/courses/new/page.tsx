import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/ui";
import CourseEditor from "@/components/admin/editors/CourseEditor";
import { emptyCourse } from "@/components/admin/editors/defaults";
import { editorProps } from "@/components/admin/editors/meta";
import { requireAdminPage } from "@/lib/auth/guard";
import { courseEditorOptions } from "../options";

export const metadata: Metadata = { title: "New course" };

export default async function NewCoursePage() {
  const session = await requireAdminPage("content.edit");
  const { meta } = editorProps(null, session);
  return (
    <>
      <PageHeader title="New programme" back={{ href: "/admin/courses", label: "Courses" }} description="Creates a draft. Nothing is public until it is approved and published." />
      <CourseEditor meta={meta} initial={emptyCourse()} {...await courseEditorOptions()} />
    </>
  );
}
