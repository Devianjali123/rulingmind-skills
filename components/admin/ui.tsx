import Link from "next/link";
import type { ReactNode } from "react";
import StatusLabel, { type StatusTone } from "@/components/ui/StatusLabel";
import { cn } from "@/lib/utils";
import { CONTENT_STATUSES, DATA_REQUEST_STATUSES, ENQUIRY_STATUSES } from "@/lib/validation/options";

/** Server-safe admin presentation helpers. */

export function PageHeader({ title, description, actions, back }: { title: string; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6">
      {back && (
        <Link href={back.href} className="text-sm text-slate-600 hover:underline">
          ← {back.label}
        </Link>
      )}
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy-900">{title}</h1>
          {description && <div className="mt-1 text-sm text-slate-600">{description}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

const CONTENT_TONE: Record<string, StatusTone> = { draft: "slate", in_review: "amber", approved: "navy", scheduled: "gold", published: "green", archived: "red" };
const DOT: Record<StatusTone, string> = {
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  slate: "bg-slate-400",
  navy: "bg-navy-600",
  red: "bg-red-500",
  gold: "bg-gold-500",
};

/**
 * Content status as plain text with a coloured dot. Deliberately not a pill or
 * badge, so it is not mistaken for a button; the row and Edit button are the controls.
 */
export function ContentStatus({ status }: { status: string }) {
  const tone = CONTENT_TONE[status] ?? "slate";
  return (
    <span className="inline-flex cursor-default items-center gap-2 text-sm text-slate-700">
      <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[tone]}`} aria-hidden="true" />
      <span className="sr-only">Status: </span>
      {(CONTENT_STATUSES as Record<string, string>)[status] ?? status}
    </span>
  );
}

const ENQ_TONE: Record<string, StatusTone> = { new: "gold", contacted: "navy", in_progress: "navy", converted: "green", responded: "green", closed: "slate", spam: "red" };
export function EnquiryStatus({ status }: { status: string }) {
  return <StatusLabel tone={ENQ_TONE[status] ?? "slate"}>{(ENQUIRY_STATUSES as Record<string, string>)[status] ?? status}</StatusLabel>;
}

const DR_TONE: Record<string, StatusTone> = { received: "gold", verifying: "amber", in_progress: "navy", completed: "green", rejected: "slate" };
export function DataRequestStatus({ status }: { status: string }) {
  return <StatusLabel tone={DR_TONE[status] ?? "slate"}>{(DATA_REQUEST_STATUSES as Record<string, string>)[status] ?? status}</StatusLabel>;
}

/** A calm, informative "nothing here yet" panel. Never shows invented data. */
export function EmptyPanel({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      {icon && (
        <span className="grid h-11 w-11 place-items-center rounded-full bg-navy-50 text-navy-700" aria-hidden="true">
          {icon}
        </span>
      )}
      <p className={cn("font-display text-base font-semibold text-navy-900", !!icon && "mt-3")}>{title}</p>
      {children && <div className="mt-1 max-w-md text-sm text-slate-600">{children}</div>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}

export function Table({ head, children, empty, emptyText = "Nothing to show yet." }: { head: string[]; children: ReactNode; empty?: boolean; emptyText?: string }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {!empty && children}
        </tbody>
      </table>
      {/* Outside the table so the message stays in view on narrow screens instead of centring across a scrolled table. */}
      {empty && <p className="sticky left-0 px-4 py-10 text-center text-sm text-slate-500">{emptyText}</p>}
    </div>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cn("px-4 py-2.5 align-top text-slate-800", className)}>{children}</td>;
}

/** GET filter bar for list pages (works without JavaScript). */
export function FilterBar({ action, children, resetHref }: { action: string; children: ReactNode; resetHref?: string }) {
  return (
    <form method="get" action={action} className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      {children}
      <button type="submit" className="h-9 rounded-md bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-700">
        Filter
      </button>
      {resetHref && (
        <Link href={resetHref} className="h-9 px-2 text-sm leading-9 text-slate-600 hover:underline">
          Reset
        </Link>
      )}
    </form>
  );
}

export function FilterSelect({ name, label, value, options }: { name: string; label: string; value?: string; options: { value: string; label: string }[] }) {
  return (
    <label className="flex w-full flex-col text-xs font-medium text-slate-600 sm:w-auto">
      {label}
      <select name={name} defaultValue={value ?? ""} className="admin-input mt-1 h-9 min-w-36 py-1">
        <option value="">All</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FilterInput({ name, label, value, type = "search", placeholder }: { name: string; label: string; value?: string; type?: string; placeholder?: string }) {
  return (
    <label className="flex w-full flex-col text-xs font-medium text-slate-600 sm:w-auto">
      {label}
      <input name={name} type={type} defaultValue={value ?? ""} placeholder={placeholder} className="admin-input mt-1 h-9 py-1" />
    </label>
  );
}

export function StatCard({ label, value, href, tone = "navy" }: { label: string; value: number | string; href?: string; tone?: "navy" | "gold" | "red" }) {
  const inner = (
    <>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={cn("mt-2 font-display text-2xl font-bold sm:text-3xl", tone === "red" ? "text-red-700" : "text-navy-900")}>{value}</p>
    </>
  );
  const cls = cn("block rounded-lg border bg-white p-4 shadow-sm sm:p-5", tone === "gold" ? "border-gold-300" : tone === "red" ? "border-red-300" : "border-slate-200");
  return href ? (
    <Link href={href} className={cn(cls, "transition hover:-translate-y-0.5 hover:border-navy-400 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0")}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

export function sp(v: string | string[] | undefined): string | undefined {
  return (Array.isArray(v) ? v[0] : v) || undefined;
}
