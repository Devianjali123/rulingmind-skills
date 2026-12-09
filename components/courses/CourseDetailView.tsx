import { CircleCheck } from "lucide-react";
import Image from "next/image";
import { LearnerEnquiryForm } from "@/components/forms/EnquiryForms";
import Reveal from "@/components/motion/Reveal";
import PageSections from "@/components/sections/PageSections";
import Button from "@/components/ui/Button";
import PageHero from "@/components/ui/PageHero";
import RichText from "@/components/ui/RichText";
import StatusLabel, { AVAILABILITY_TONE } from "@/components/ui/StatusLabel";
import { topicIcon } from "@/components/visuals/topics";
import { formatDate, formatFee } from "@/lib/format";
import { AVAILABILITY, CTA_TYPES, FORMATS, LEVELS, PROGRAMME_TYPES } from "@/lib/validation/options";
import type { PublicSettings } from "@/services/settings";
import type { CmsPage, CourseDetail } from "@/types";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-slate-100 py-3 text-sm last:border-0">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-medium text-navy-900">{children}</dd>
    </div>
  );
}

function Block({ title, id, children }: { title: string; id: string; children: React.ReactNode }) {
  return (
    <Reveal as="section" aria-labelledby={id} className="border-t border-slate-200 pt-10">
      <h2 id={id} className="flex items-center gap-3 text-2xl font-bold tracking-tight">
        <span className="h-6 w-1 rounded-full bg-gradient-to-b from-gold-400 to-gold-600" aria-hidden="true" />
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </Reveal>
  );
}

/**
 * The body of a course detail page. Shared by the public page (/courses/[slug])
 * and the admin preview (/preview/courses/[id]) so both render identically.
 */
export default function CourseDetailView({
  course,
  programmeOptions,
  shared,
  settings,
}: {
  course: CourseDetail;
  programmeOptions: { value: string; label: string }[];
  /** Published shared sections for every course page (Admin → Pages → Course detail pages). */
  shared: CmsPage | null;
  settings: PublicSettings;
}) {
  const cta =
    course.availability === "closed"
      ? { label: "Register interest in future dates", href: "#enquire" }
      : course.ctaType === "corporate_cohort"
        ? { label: CTA_TYPES.corporate_cohort, href: "/corporate-training#enquiry" }
        : { label: course.availability === "interest_only" ? "Register interest" : "Enquire about this programme", href: "#enquire" };

  return (
    <>
      <PageHero
        breadcrumbs={[{ label: "Courses", href: "/courses" }, ...(course.category ? [{ label: course.category.name, href: `/courses?category=${course.category.slug}` }] : []), { label: course.title }]}
        eyebrow={course.category?.name ?? PROGRAMME_TYPES[course.programmeType]}
        icon={topicIcon(course.category?.name, course.title)}
        title={course.title}
        lede={course.summary}
      >
        <div className="flex flex-wrap gap-2">
          <StatusLabel tone={AVAILABILITY_TONE[course.availability]}>{AVAILABILITY[course.availability]}</StatusLabel>
          <StatusLabel tone="navy">{LEVELS[course.level]}</StatusLabel>
          <StatusLabel tone="navy">{FORMATS[course.format]}</StatusLabel>
        </div>
      </PageHero>

      <div className="container-page grid gap-12 py-14 lg:grid-cols-3">
        <div className="space-y-10 lg:col-span-2">
          {course.image && (
            <Image src={course.image.src} alt={course.image.alt} width={1200} height={675} priority sizes="(min-width: 1024px) 66vw, 100vw" className="h-auto w-full rounded-xl" />
          )}
          {course.description && (
            <section aria-labelledby="overview">
              <h2 id="overview" className="flex items-center gap-3 text-2xl font-bold tracking-tight">
                <span className="h-6 w-1 rounded-full bg-gradient-to-b from-gold-400 to-gold-600" aria-hidden="true" />
                Overview
              </h2>
              <RichText text={course.description} className="mt-5" />
            </section>
          )}

          {course.learningOutcomes.length > 0 && (
            <Block title="What you will be able to do" id="outcomes">
              <ul className="grid gap-3 sm:grid-cols-2">
                {course.learningOutcomes.map((o) => (
                  <li key={o} className="group flex gap-3 rounded-xl border border-navy-100 bg-navy-50/60 p-4 text-sm text-slate-700 transition-colors hover:border-navy-200 hover:bg-white">
                    <CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-gold-600 transition-transform duration-300 group-hover:scale-110" aria-hidden="true" />
                    {o}
                  </li>
                ))}
              </ul>
            </Block>
          )}

          {course.skills.length > 0 && (
            <Block title="Skills covered" id="skills">
              <ul className="flex flex-wrap gap-2">
                {course.skills.map((t) => (
                  <li key={t} className="rounded-full border border-navy-100 bg-white px-3.5 py-1.5 text-sm font-medium text-navy-800 shadow-sm transition-colors hover:border-navy-300">
                    {t}
                  </li>
                ))}
              </ul>
            </Block>
          )}

          {(course.audience || course.prerequisites || course.eligibility || course.tools) && (
            <Block title="Who it is for and what you need" id="prerequisites">
              <dl className="space-y-5">
                {course.audience && (
                  <div>
                    <dt className="font-semibold text-navy-900">Intended audience</dt>
                    <dd className="mt-1 text-slate-700">{course.audience}</dd>
                  </div>
                )}
                {course.prerequisites && (
                  <div>
                    <dt className="font-semibold text-navy-900">Prerequisites</dt>
                    <dd className="mt-1">
                      <RichText text={course.prerequisites} />
                    </dd>
                  </div>
                )}
                {course.eligibility && (
                  <div>
                    <dt className="font-semibold text-navy-900">Eligibility</dt>
                    <dd className="mt-1">
                      <RichText text={course.eligibility} />
                    </dd>
                  </div>
                )}
                {course.tools && (
                  <div>
                    <dt className="font-semibold text-navy-900">Tools, software and equipment</dt>
                    <dd className="mt-1 text-slate-700">{course.tools}</dd>
                  </div>
                )}
              </dl>
            </Block>
          )}

          {course.modules.length > 0 && (
            <Block title="Syllabus" id="syllabus">
              <ol className="space-y-3">
                {course.modules.map((m, i) => (
                  <li key={`${m.title}-${i}`} className="card-lift rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-base font-semibold">
                        <span className="mr-2 text-gold-700">{String(i + 1).padStart(2, "0")}</span>
                        {m.title}
                      </h3>
                      {m.durationText && <span className="text-sm text-slate-500">{m.durationText}</span>}
                    </div>
                    {m.description && <RichText text={m.description} className="mt-2 text-sm" />}
                  </li>
                ))}
              </ol>
              {course.assessmentInfo && (
                <div className="mt-6">
                  <h3 className="font-semibold">Assessment and participation</h3>
                  <RichText text={course.assessmentInfo} className="mt-2" />
                </div>
              )}
            </Block>
          )}

          {(course.scheduleText || course.location || course.trainerDetails || course.supportDetails) && (
            <Block title="Delivery" id="delivery">
              <dl className="space-y-5">
                {course.scheduleText && (
                  <div>
                    <dt className="font-semibold text-navy-900">Schedule</dt>
                    <dd className="mt-1 text-slate-700">
                      {course.scheduleText}
                      {course.timezone ? ` (${course.timezone})` : ""}
                    </dd>
                  </div>
                )}
                {course.location && (
                  <div>
                    <dt className="font-semibold text-navy-900">Location</dt>
                    <dd className="mt-1 text-slate-700">{course.location}</dd>
                  </div>
                )}
                {course.trainerDetails && (
                  <div>
                    <dt className="font-semibold text-navy-900">Trainer</dt>
                    <dd className="mt-1">
                      <RichText text={course.trainerDetails} />
                    </dd>
                  </div>
                )}
                {course.supportDetails && (
                  <div>
                    <dt className="font-semibold text-navy-900">Learner support</dt>
                    <dd className="mt-1 text-slate-700">{course.supportDetails}</dd>
                  </div>
                )}
              </dl>
            </Block>
          )}

          {(course.completionCriteria || course.certificateWording || course.affiliationText) && (
            <Block title="Completion" id="completion">
              {course.completionCriteria && <RichText text={course.completionCriteria} />}
              {course.certificateWording && (
                <p className="mt-4 rounded-lg border-l-2 border-gold-500 bg-gold-50 p-4 text-sm text-slate-800">{course.certificateWording}</p>
              )}
              {course.affiliationText && <p className="mt-4 text-sm text-slate-700">{course.affiliationText}</p>}
            </Block>
          )}

          {(course.cancellationTerms || course.feeIncludes) && (
            <Block title="Fees and terms" id="terms">
              {course.feeIncludes && <p className="text-slate-700">Included: {course.feeIncludes}</p>}
              {course.cancellationTerms && <RichText text={course.cancellationTerms} className="mt-3" />}
            </Block>
          )}

          <Reveal as="section" id="enquire" aria-labelledby="enquire-heading" className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[var(--shadow-card)] sm:p-10">
            <p className="eyebrow">{course.availability === "open" ? "Enquire" : "Register interest"}</p>
            <h2 id="enquire-heading" className="mt-3 text-2xl font-bold">
              {course.availability === "closed" ? "This programme is closed — register interest in future dates" : `Ask about ${course.title}`}
            </h2>
            <p className="mt-2 text-sm text-slate-600">There is no online payment on this site. Our team will review your enquiry.</p>
            <div className="mt-8">
              <LearnerEnquiryForm programmeOptions={programmeOptions} defaultProgramme={course.slug} />
            </div>
          </Reveal>
        </div>

        <aside className="order-first lg:sticky lg:top-28 lg:order-none lg:self-start" aria-label="Programme summary">
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[var(--shadow-card-hover)]">
            <div className="h-1.5 bg-gradient-to-r from-navy-900 via-azure-600 to-gold-500" aria-hidden="true" />
            <div className="p-6">
              <p className="text-sm text-slate-500">Fee</p>
              <p className="mt-1 font-display text-2xl font-bold text-navy-900">{course.fee ? formatFee(course.fee.amount, course.fee.currency) : "Request details"}</p>
              {course.fee && course.feeTaxNote && <p className="mt-1 text-xs text-slate-500">{course.feeTaxNote}</p>}
              <dl className="mt-5">
                <Fact label="Status">{AVAILABILITY[course.availability]}</Fact>
                <Fact label="Level">{LEVELS[course.level]}</Fact>
                <Fact label="Format">{FORMATS[course.format]}</Fact>
                {course.durationText && <Fact label="Duration">{course.durationText}</Fact>}
                {course.durationHours != null && <Fact label="Hours">{course.durationHours}</Fact>}
                {course.startDate && <Fact label="Starts">{formatDate(course.startDate)}</Fact>}
                {course.endDate && <Fact label="Ends">{formatDate(course.endDate)}</Fact>}
                {course.seatLimit != null && <Fact label="Seats">{course.seatLimit}</Fact>}
              </dl>
              <Button href={cta.href} variant="gold" className="mt-6 w-full" arrow>
                {cta.label}
              </Button>
              {course.lastReviewedAt && <p className="mt-4 text-xs text-slate-500">Details last reviewed {formatDate(course.lastReviewedAt)}.</p>}
            </div>
          </div>
        </aside>
      </div>
      {shared && shared.sections.length > 0 && <PageSections sections={shared.sections} settings={settings} startSoft offset={1} />}
    </>
  );
}
