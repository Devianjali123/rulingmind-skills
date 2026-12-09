import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PreviewBanner from "@/components/PreviewBanner";
import CourseDetailView from "@/components/courses/CourseDetailView";
import { requireAdminPage } from "@/lib/auth/guard";
import { getPublishedPage } from "@/services/cms-pages";
import { getCoursePreview } from "@/services/content-preview";
import { getPublicSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Course preview", robots: { index: false, follow: false } };

/** Admin-only preview of a course's latest saved content (or its changes waiting for approval), in the real page design. */
export default async function CoursePreview({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage("content.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const [found, shared, settings] = await Promise.all([getCoursePreview(id), getPublishedPage("course-detail"), getPublicSettings()]);
  if (!found) notFound();
  const { course } = found;
  return (
    <>
      <PreviewBanner source={found.source} status={found.status} editorHref={`/admin/courses/${id}`}>
        {" "}Public address once published: /courses/{course.slug}
      </PreviewBanner>
      <CourseDetailView course={course} programmeOptions={[{ value: course.slug, label: course.title }]} shared={shared} settings={settings} />
    </>
  );
}
