import { BookOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import CourseCard from "@/components/courses/CourseCard";
import CourseFilters from "@/components/courses/CourseFilters";
import Reveal from "@/components/motion/Reveal";
import PageSections from "@/components/sections/PageSections";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import PageHero from "@/components/ui/PageHero";
import Pagination from "@/components/ui/Pagination";
import { pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { getActiveCategories, searchCourses } from "@/services/catalogue";
import { getPublishedPage } from "@/services/cms-pages";
import { pageView } from "@/services/page-view";
import { getPublicSettings } from "@/services/settings";
import type { CategorySummary, CourseCardData } from "@/types";
import LinkPendingIndicator from "@/components/ui/LinkPendingIndicator";

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const page = await getPublishedPage("courses");
  const sp = await searchParams;
  const filtered = Object.keys(sp).length > 0;
  return pageMetadata({
    title: page?.seoTitle ?? "Courses",
    description: page?.seoDescription ?? "Search current RULINGMIND Skills programmes by topic, level, format and availability.",
    path: "/courses",
    noindex: filtered, // filtered/paged views are not indexed; the canonical is /courses
  });
}

export default async function CoursesPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const filters = {
    q: one(sp.q)?.slice(0, 100),
    category: one(sp.category),
    level: one(sp.level),
    format: one(sp.format),
    availability: one(sp.availability),
  };
  const pageNo = Number(one(sp.page) ?? 1) || 1;
  const [cms, settings] = await Promise.all([getPublishedPage("courses"), getPublicSettings()]);
  const v = pageView("courses", cms, settings);

  let categories: CategorySummary[] = [];
  let result: { items: CourseCardData[]; total: number; page: number; pageCount: number } | null = null;
  let failed = false;
  try {
    [categories, result] = await Promise.all([getActiveCategories(), searchCourses({ ...filters, page: pageNo })]);
  } catch (err) {
    console.error("[courses] catalogue unavailable:", err instanceof Error ? err.message : err);
    failed = true;
  }
  const filtering = Object.values(filters).some(Boolean);

  /** Category quick filter keeps the other filters and resets paging. */
  const categoryHref = (slug?: string) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...filters, category: slug })) if (v) qs.set(k, v);
    const s = qs.toString();
    return s ? `/courses?${s}` : "/courses";
  };
  const chip = (active: boolean) =>
    cn(
      "relative",
      "inline-flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-all duration-300 hover:-translate-y-0.5",
      active ? "border-navy-900 bg-navy-900 text-white shadow-md shadow-navy-900/20" : "border-slate-300 bg-white text-navy-900 hover:border-navy-900 hover:shadow-sm"
    );
  const withCourses = categories.filter((c) => c.course_count > 0);

  return (
    <>
      <PageHero
        breadcrumbs={[{ label: "Courses" }]}
        eyebrow={v.eyebrow ?? undefined}
        icon={BookOpen}
        title={v.heading}
        lede={v.body}
        cta={v.cta}
        secondaryCta={v.secondaryCta}
        image={v.heroImage}
      />
      <section className="bg-brand-soft py-12" aria-labelledby="results-heading">
        <div className="container-page">
          {withCourses.length > 0 && (
            <nav aria-label="Course topics" className="mb-6">
              <ul className="flex flex-wrap gap-2">
                <li>
                  <Link href={categoryHref(undefined)} className={chip(!filters.category)} aria-current={!filters.category ? "page" : undefined}>
                    All topics
                    <LinkPendingIndicator />
                  </Link>
                </li>
                {withCourses.map((c) => (
                  <li key={c.slug}>
                    <Link href={categoryHref(c.slug)} className={chip(filters.category === c.slug)} aria-current={filters.category === c.slug ? "page" : undefined}>
                      {c.name}
                      <span className={cn("rounded-full px-1.5 text-xs tabular-nums", filters.category === c.slug ? "bg-white/20" : "bg-navy-50 text-navy-700")}>{c.course_count}</span>
                      <LinkPendingIndicator />
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <CourseFilters categories={categories} values={filters} />

          <div className="mt-10">
            <h2 id="results-heading" className="sr-only">
              Results
            </h2>
            {failed ? (
              <EmptyState title="The course catalogue is temporarily unavailable" tone="error" action={<Button href="/contact">Contact us</Button>}>
                Please try again shortly, or send us an enquiry and we will help you find a suitable programme.
              </EmptyState>
            ) : result && result.items.length > 0 ? (
              <>
                <p className="mb-6 text-sm text-slate-600" role="status">
                  Showing {result.items.length} of {result.total} programme{result.total === 1 ? "" : "s"}
                  {filtering ? " matching your filters" : ""}.
                </p>
                <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {result.items.map((c, i) => (
                    <Reveal as="li" key={c.id} delay={i % 3}>
                      <CourseCard course={c} />
                    </Reveal>
                  ))}
                </ul>
                <Pagination page={result.page} pageCount={result.pageCount} basePath="/courses" params={filters} />
              </>
            ) : filtering ? (
              <EmptyState
                title="No programmes match your filters"
                action={
                  <>
                    <Button href="/courses" variant="outline">
                      Reset filters
                    </Button>
                    <Button href="/contact#enquiry">Ask us instead</Button>
                  </>
                }
              >
                Try fewer filters or a different keyword — or tell us what you want to learn.
              </EmptyState>
            ) : (
              <EmptyState title="Programmes are being finalised" action={<Button href="/contact#enquiry">Tell us what you want to learn</Button>}>
                We publish programmes here once their details have been confirmed. Send us an enquiry and we will let you know what is available.
              </EmptyState>
            )}
          </div>
        </div>
      </section>
      <PageSections sections={v.sections} settings={settings} offset={1} />
    </>
  );
}
