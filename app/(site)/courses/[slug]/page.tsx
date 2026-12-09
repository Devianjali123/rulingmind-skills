import type { Metadata } from "next";
import { notFound } from "next/navigation";
import JsonLd from "@/components/JsonLd";
import CourseDetailView from "@/components/courses/CourseDetailView";
import { plainText } from "@/lib/content/rich-text";
import { pageMetadata } from "@/lib/seo";
import { LEVELS } from "@/lib/validation/options";
import { getCourseBySlug, getEnquiryProgrammeOptions } from "@/services/catalogue";
import { getPublishedPage } from "@/services/cms-pages";
import { getPublicSettings } from "@/services/settings";
import { SITE } from "@/utils/constants";

type Params = Promise<{ slug: string }>;

const load = (slug: string) => getCourseBySlug(slug);

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const course = await load((await params).slug);
  if (!course) return { title: "Course not found" };
  return pageMetadata({
    title: course.seoTitle ?? course.title,
    description: course.seoDescription ?? plainText(course.summary),
    path: `/courses/${course.slug}`,
    canonical: course.canonicalUrl,
  });
}

export default async function CourseDetailPage({ params }: { params: Params }) {
  const { slug } = await params;
  const course = await load(slug);
  if (!course) notFound();
  const [programmeOptions, shared, settings] = await Promise.all([
    getEnquiryProgrammeOptions().catch(() => [{ value: course.slug, label: course.title }]),
    getPublishedPage("course-detail"),
    getPublicSettings(),
  ]);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Course",
          name: course.title,
          description: plainText(course.summary, 300),
          url: `${SITE.url}/courses/${course.slug}`,
          provider: { "@type": "Organization", name: SITE.name, url: SITE.url },
          ...(course.learningOutcomes.length ? { teaches: course.learningOutcomes } : {}),
          educationalLevel: LEVELS[course.level],
          ...(course.fee ? { offers: { "@type": "Offer", price: course.fee.amount, priceCurrency: course.fee.currency, category: "Paid" } } : {}),
        }}
      />
      <CourseDetailView course={course} programmeOptions={programmeOptions} shared={shared} settings={settings} />
    </>
  );
}
