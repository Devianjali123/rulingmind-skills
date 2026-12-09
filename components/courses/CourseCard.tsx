import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import StatusLabel, { AVAILABILITY_TONE } from "@/components/ui/StatusLabel";
import CourseCover from "@/components/visuals/CourseCover";
import { coverTone, topicIcon } from "@/components/visuals/topics";
import { formatDate, formatFee } from "@/lib/format";
import { AVAILABILITY, FORMATS, LEVELS, PROGRAMME_TYPES } from "@/lib/validation/options";
import type { CourseCardData } from "@/types";
import LinkPendingIndicator from "@/components/ui/LinkPendingIndicator";

/**
 * Course card (handoff §3): title, short learning outcome, category, level,
 * delivery format, duration, fee or “Request details”, and a clear
 * open / closed / interest-only status.
 */
export default function CourseCard({ course, headingLevel = "h3" }: { course: CourseCardData; headingLevel?: "h2" | "h3" }) {
  const H = headingLevel;
  return (
    <article className="card-lift group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[var(--shadow-card)]">
      {course.image ? (
        <div className="zoom-frame">
          <Image src={course.image.src} alt={course.image.alt} width={640} height={360} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="aspect-video w-full object-cover" />
        </div>
      ) : (
        <CourseCover icon={topicIcon(course.category?.name, course.title)} tone={coverTone(course.slug)} label={course.category?.name ?? PROGRAMME_TYPES[course.programmeType]} />
      )}
      <div className="h-0.5 w-full origin-left scale-x-0 bg-gradient-to-r from-gold-500 to-azure-500 transition-transform duration-500 group-hover:scale-x-100" aria-hidden="true" />
      <div className="flex flex-1 flex-col p-6">
        <div className="flex flex-wrap items-center gap-2">
          <StatusLabel tone={AVAILABILITY_TONE[course.availability]}>{AVAILABILITY[course.availability]}</StatusLabel>
          {course.programmeType !== "course" && <StatusLabel tone="navy">{PROGRAMME_TYPES[course.programmeType]}</StatusLabel>}
        </div>
        {course.category && <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-navy-600">{course.category.name}</p>}
        <H className="mt-2 text-lg font-bold leading-snug">
          <Link href={`/courses/${course.slug}`} className="after:absolute after:inset-0 hover:underline focus-visible:outline-none">
            {course.title}
            <LinkPendingIndicator className="inset-x-0 bottom-0 h-1 rounded-none" />
          </Link>
        </H>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">{course.summary}</p>

        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-slate-100 pt-4 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Level</dt>
            <dd className="font-medium text-navy-900">{LEVELS[course.level]}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Format</dt>
            <dd className="font-medium text-navy-900">{FORMATS[course.format]}</dd>
          </div>
          {course.durationText && (
            <div>
              <dt className="text-xs text-slate-500">Duration</dt>
              <dd className="font-medium text-navy-900">{course.durationText}</dd>
            </div>
          )}
          {course.startDate && (
            <div>
              <dt className="text-xs text-slate-500">Starts</dt>
              <dd className="font-medium text-navy-900">{formatDate(course.startDate)}</dd>
            </div>
          )}
        </dl>

        <div className="mt-auto flex items-center justify-between pt-6">
          <p className="text-sm font-semibold text-navy-900">{course.fee ? formatFee(course.fee.amount, course.fee.currency) : "Request details"}</p>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-700 group-hover:text-navy-900" aria-hidden="true">
            View details
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </article>
  );
}
