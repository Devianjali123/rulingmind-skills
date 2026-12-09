import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/ui";
import CourseEditor from "@/components/admin/editors/CourseEditor";
import { editorProps } from "@/components/admin/editors/meta";
import { FormMessage } from "@/components/admin/fields";
import { requireAdminPage } from "@/lib/auth/guard";
import { getEntity } from "@/services/content-store";
import { courseEditorOptions } from "../options";

export const metadata: Metadata = { title: "Edit course" };

export default async function EditCoursePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const session = await requireAdminPage("content.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const record = await getEntity("course", id);
  if (!record) notFound();
  const { meta, initial } = editorProps(record, session);
  return (
    <>
      <PageHeader title={String(record.data.title)} back={{ href: "/admin/courses", label: "Courses" }} />
      {(await searchParams).created && (
        <div className="mb-4">
          <FormMessage kind="success">Draft created. Submit it for review when it is ready.</FormMessage>
        </div>
      )}
      <CourseEditor key={record.updatedAt.toString()} meta={meta} initial={initial!} {...await courseEditorOptions()} />
    </>
  );
}
