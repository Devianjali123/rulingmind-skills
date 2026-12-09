import { Search, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { options } from "@/lib/validation/options";
import type { CategorySummary } from "@/types";
import LinkPendingIndicator from "@/components/ui/LinkPendingIndicator";

interface CourseFiltersProps {
  categories: CategorySummary[];
  values: { q?: string; category?: string; level?: string; format?: string; availability?: string };
}

/**
 * Search + filters as a plain GET form: works without JavaScript, results are
 * shareable URLs, and every control has a visible label.
 */
export default function CourseFilters({ categories, values }: CourseFiltersProps) {
  const hasFilters = Object.values(values).some(Boolean);
  const selectCls = "admin-input h-11";
  return (
    <form method="get" action="/courses" role="search" aria-label="Search and filter courses" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2">
          <label htmlFor="q" className="block text-sm font-medium text-navy-900">
            Keyword
          </label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input id="q" name="q" type="search" defaultValue={values.q} maxLength={100} placeholder="e.g. cloud, Linux, Python" className={`${selectCls} pl-9`} />
          </div>
        </div>
        <div>
          <label htmlFor="category" className="block text-sm font-medium text-navy-900">
            Topic
          </label>
          <select id="category" name="category" defaultValue={values.category ?? ""} className={`${selectCls} mt-1`}>
            <option value="">All topics</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="level" className="block text-sm font-medium text-navy-900">
            Level
          </label>
          <select id="level" name="level" defaultValue={values.level ?? ""} className={`${selectCls} mt-1`}>
            <option value="">Any level</option>
            {options.levels.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="format" className="block text-sm font-medium text-navy-900">
            Format
          </label>
          <select id="format" name="format" defaultValue={values.format ?? ""} className={`${selectCls} mt-1`}>
            <option value="">Any format</option>
            {options.formats.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="availability" className="block text-sm font-medium text-navy-900">
            Availability
          </label>
          <select id="availability" name="availability" defaultValue={values.availability ?? ""} className={`${selectCls} mt-1`}>
            <option value="">Any</option>
            {options.availability.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          className="btn-shine inline-flex h-11 items-center gap-2 rounded-lg bg-navy-900 px-5 text-sm font-semibold text-white shadow-md shadow-navy-900/15 transition-all duration-300 hover:-translate-y-0.5 hover:bg-navy-800"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Apply filters
        </button>
        {hasFilters && (
          <Link href="/courses" className="relative inline-flex min-h-10 items-center px-1 text-sm font-semibold text-navy-700 underline decoration-gold-500 underline-offset-4 hover:text-navy-900">
            Reset filters
            <LinkPendingIndicator />
          </Link>
        )}
      </div>
    </form>
  );
}
