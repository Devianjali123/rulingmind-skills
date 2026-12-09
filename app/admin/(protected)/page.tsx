import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, StatCard } from "@/components/admin/ui";
import { can, requireAdminPage } from "@/lib/auth/guard";
import { formatDateTime } from "@/lib/format";
import { BreakdownBarChart, DailyColumnChart } from "@/components/admin/charts";
import { ENQUIRY_FORM_TYPES, ENQUIRY_STATUSES, labelFor } from "@/lib/validation/options";
import { getDashboardStats, getEnquiryTrends, listActivity } from "@/services/reports";

export const metadata: Metadata = { title: "Dashboard" };

export default async function AdminDashboard() {
  const session = await requireAdminPage();
  const [stats, trends] = await Promise.all([getDashboardStats(session), getEnquiryTrends(session)]);
  const activity = can(session, "audit.view") ? (await listActivity({ page: 1 }, 8)).items : [];
  const has = (k: string) => k in stats;

  return (
    <>
      <PageHeader title={`Welcome, ${session.user.name.split(" ")[0]}`} description="Overview of enquiries, content and privacy work that needs attention." />

      {Object.keys(stats).length === 0 && (
        <p className="rounded-lg border border-slate-200 bg-white p-6 text-slate-600">Your role has no dashboard statistics. Use the menu to reach your areas.</p>
      )}

      {has("new_enquiries") && (
        <section aria-labelledby="enq-h" className="mb-8">
          <h2 id="enq-h" className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-600">
            Enquiries{!can(session, "enquiries.view_all") && " assigned to you"}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
            <StatCard label="New" value={stats.new_enquiries} href="/admin/enquiries?status=new" tone={stats.new_enquiries ? "gold" : "navy"} />
            <StatCard label="In progress" value={stats.in_progress} href="/admin/enquiries?status=in_progress" />
            <StatCard label="Last 30 days" value={stats.last_30_days} href="/admin/enquiries" />
            <StatCard label="Flagged as possible spam" value={stats.flagged} href="/admin/enquiries?status=new" tone={stats.flagged ? "red" : "navy"} />
            <StatCard label="Follow-up due" value={stats.follow_up_due} href="/admin/enquiries?followUp=due" tone={stats.follow_up_due ? "red" : "navy"} />
          </div>
          {trends && (
            <div className="mt-4 grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold text-navy-900">Enquiries per day</h3>
                  <p className="text-xs text-slate-500">Last 30 days · {trends.total} total · spam excluded</p>
                </div>
                <div className="mt-3">
                  <DailyColumnChart data={trends.daily} label={`Enquiries per day over the last 30 days, ${trends.total} in total`} />
                </div>
              </div>
              <div className="grid min-w-0 gap-4">
                <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="mb-3 font-semibold text-navy-900">By form type</h3>
                  <BreakdownBarChart label="Enquiries in the last 30 days by form type" data={trends.byType.map((r) => ({ label: labelFor(ENQUIRY_FORM_TYPES, r.key), n: r.n }))} />
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="mb-3 font-semibold text-navy-900">By status</h3>
                  <BreakdownBarChart label="Enquiries in the last 30 days by status" data={trends.byStatus.map((r) => ({ label: labelFor(ENQUIRY_STATUSES, r.key), n: r.n }))} />
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {has("live_courses") && (
        <section aria-labelledby="content-h" className="mb-8">
          <h2 id="content-h" className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-600">
            Content
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
            <StatCard label="Live courses" value={stats.live_courses} href="/admin/courses?status=published" />
            <StatCard label="Draft courses" value={stats.draft_courses} href="/admin/courses?status=draft" />
            <StatCard label="Live insights" value={stats.live_articles} href="/admin/articles" />
            <StatCard label="Awaiting approval" value={stats.awaiting_review} href="/admin/reviews" tone={stats.awaiting_review ? "gold" : "navy"} />
            <StatCard label="Courses due for review" value={stats.review_due} href="/admin/courses" tone={stats.review_due ? "red" : "navy"} />
          </div>
          <nav aria-label="Content shortcuts" className="mt-4 flex flex-wrap gap-2 text-sm">
            {(
              [
                ["/admin/pages", "Edit pages", "content.view"],
                ["/admin/navigation", "Edit navigation", "navigation.manage"],
                ["/admin/courses/new", "New course", "content.edit"],
                ["/admin/articles/new", "New insight", "content.edit"],
              ] as const
            )
              .filter(([, , perm]) => can(session, perm))
              .map(([href, text]) => (
              <Link key={href} href={href} className="rounded-full border border-slate-300 bg-white px-3 py-1.5 font-medium text-navy-800 transition-colors hover:border-gold-500 hover:bg-gold-50">
                {text}
              </Link>
            ))}
          </nav>
        </section>
      )}

      {(has("open_privacy") || has("security_warnings_24h")) && (
        <section aria-labelledby="priv-h" className="mb-8">
          <h2 id="priv-h" className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-600">
            Privacy &amp; security
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {has("open_privacy") && <StatCard label="Open privacy requests" value={stats.open_privacy} href="/admin/privacy-requests" tone={stats.open_privacy ? "gold" : "navy"} />}
            {has("overdue_privacy") && <StatCard label="Overdue privacy requests" value={stats.overdue_privacy} href="/admin/privacy-requests" tone={stats.overdue_privacy ? "red" : "navy"} />}
            {has("security_warnings_24h") && (
              <StatCard label="Security warnings (24 h)" value={stats.security_warnings_24h} href="/admin/audit?tab=security" tone={stats.security_warnings_24h ? "red" : "navy"} />
            )}
          </div>
        </section>
      )}

      {activity.length > 0 && (
        <section aria-labelledby="act-h" className="rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
            <h2 id="act-h" className="text-sm font-semibold uppercase tracking-wide text-slate-700">
              Recent activity
            </h2>
            <Link href="/admin/audit" className="text-sm text-navy-800 underline">
              All activity
            </Link>
          </div>
          <ul className="divide-y divide-slate-100">
            {activity.map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-2 px-5 py-2.5 text-sm">
                <span>
                  <span className="font-medium text-slate-900">{a.admin_name ?? "System"}</span> — {a.summary}
                </span>
                <span className="text-xs text-slate-500">{formatDateTime(a.created_at)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
