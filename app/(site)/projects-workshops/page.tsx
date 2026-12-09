import { Wrench } from "lucide-react";
import type { Metadata } from "next";
import CourseCard from "@/components/courses/CourseCard";
import Reveal from "@/components/motion/Reveal";
import PageSections from "@/components/sections/PageSections";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import PageHero from "@/components/ui/PageHero";
import { pageMetadata } from "@/lib/seo";
import { getCoursesByTypes } from "@/services/catalogue";
import { getPublishedPage } from "@/services/cms-pages";
import { pageView } from "@/services/page-view";
import { getPublicSettings } from "@/services/settings";
import type { CourseCardData } from "@/types";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublishedPage("projects-workshops");
  return pageMetadata({
    title: page?.seoTitle ?? "Projects & Workshops",
    description: page?.seoDescription ?? "Confirmed short-format and hands-on workshops and guided projects.",
    path: "/projects-workshops",
  });
}

export default async function ProjectsWorkshopsPage() {
  const [cms, settings] = await Promise.all([getPublishedPage("projects-workshops"), getPublicSettings()]);
  const v = pageView("projects-workshops", cms, settings);
  let items: CourseCardData[] = [];
  let failed = false;
  try {
    items = await getCoursesByTypes(["workshop", "project"], 30);
  } catch {
    failed = true;
  }
  const [first, ...rest] = v.sections;
  const interestHref = v.sections.some((s) => s.type === "form") ? "#enquiry" : "/contact#enquiry";
  return (
    <>
      <PageHero breadcrumbs={[{ label: "Projects & Workshops" }]} eyebrow={v.eyebrow ?? undefined} icon={Wrench} title={v.heading} lede={v.body} cta={v.cta} secondaryCta={v.secondaryCta} image={v.heroImage} />
      {first && <PageSections sections={[first]} settings={settings} />}
      <section className="bg-brand-soft py-16" aria-labelledby="pw-heading">
        <div className="container-page">
          <h2 id="pw-heading" className="sr-only">
            Current projects and workshops
          </h2>
          {failed ? (
            <EmptyState title="Listings are temporarily unavailable" tone="error" action={<Button href="/contact">Contact us</Button>}>
              Please try again shortly.
            </EmptyState>
          ) : items.length ? (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((c, i) => (
                <Reveal as="li" key={c.id} delay={i % 3}>
                  <CourseCard course={c} />
                </Reveal>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No projects or workshops are published yet"
              action={
                <>
                  <Button href={interestHref}>Register interest</Button>
                  <Button href="/college-partnerships" variant="outline">
                    For colleges
                  </Button>
                </>
              }
            >
              We list projects and workshops here once their details are confirmed. Tell us what you would like to practise and we will keep you informed.
            </EmptyState>
          )}
        </div>
      </section>
      {rest.length > 0 && <PageSections sections={rest} settings={settings} offset={first ? 1 : 0} />}
    </>
  );
}
