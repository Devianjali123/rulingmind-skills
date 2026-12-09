import { BarChart3 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BreakdownBarChart } from "@/components/admin/charts";
import { Card } from "@/components/admin/fields";
import { EmptyPanel, PageHeader, StatCard } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/guard";
import { ENQUIRY_FORM_TYPES, ENQUIRY_STATUSES, labelFor } from "@/lib/validation/options";
import { getEnquiryReport } from "@/services/reports";

export const metadata: Metadata = { title: "Reports" };

const TYPES = Object.keys(ENQUIRY_FORM_TYPES) as (keyof typeof ENQUIRY_FORM_TYPES)[];
const MONTH = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
const monthLabel = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return y && m ? MONTH.format(new Date(Date.UTC(y, m - 1, 1))) : ym;
};

export default async function ReportsPage() {
  await requireAdminPage("reports.view");
  const { byMonth, byStatus, byCourse, spam } = await getEnquiryReport();
  const months = [...new Set(byMonth.map((r) => r.month))];
  const cell = (m: string, t: string) => Number(byMonth.find((r) => r.month === m && r.enquiry_type === t)?.n ?? 0);
  const total12 = byMonth.reduce((sum, r) => sum + Number(r.n), 0);
  const allTime = byStatus.reduce((sum, r) => sum + Number(r.n), 0);
  const awaiting = Number(byStatus.find((r) => r.status === "new")?.n ?? 0);
  const last30 = Number(spam?.total ?? 0);
  const flagged30 = Number(spam?.spam ?? 0);

  return (
    <>
      <PageHeader title="Reports" description="Enquiry volumes over the last 12 months (spam excluded). Counts only — no personal data." />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Enquiries, last 12 months" value={total12} />
        <StatCard label="Submissions, last 30 days" value={last30} />
        <StatCard label="Spam or flagged, last 30 days" value={flagged30} tone={flagged30 > 0 ? "gold" : "navy"} />
        <StatCard label="New, awaiting action" value={awaiting} href={awaiting > 0 ? "/admin/enquiries?status=new" : undefined} />
      </div>
      {allTime === 0 ? (
        <div className="mt-6">
          <EmptyPanel
            icon={<BarChart3 className="h-5 w-5" />}
            title="No enquiries have been received yet"
            action={
              <Link href="/admin/enquiries" className="inline-flex min-h-10 items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-navy-900 hover:border-navy-500">
                Open enquiries
              </Link>
            }
          >
            Reports fill in automatically as visitors submit the website&apos;s enquiry forms: monthly volumes by type, top programmes and status breakdown.
          </EmptyPanel>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 xl:grid-cols-2 [&>*]:min-w-0">
          <Card title="Enquiries by month and type" className="xl:col-span-2">
            {months.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No enquiries in the last 12 months.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="text-left text-xs uppercase tracking-wide text-slate-600">
                    <tr>
                      <th scope="col" className="py-2 pr-4">Month</th>
                      {TYPES.map((t) => (
                        <th key={t} scope="col" className="py-2 pr-4 text-right">{ENQUIRY_FORM_TYPES[t]}</th>
                      ))}
                      <th scope="col" className="py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {months.map((m) => (
                      <tr key={m}>
                        <th scope="row" className="whitespace-nowrap py-2 pr-4 text-left font-medium">{monthLabel(m)}</th>
                        {TYPES.map((t) => (
                          <td key={t} className="py-2 pr-4 text-right">{cell(m, t)}</td>
                        ))}
                        <td className="py-2 text-right font-semibold">{TYPES.reduce((s, t) => s + cell(m, t), 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <Card title="Top programmes by enquiries">
            <BreakdownBarChart label="Top programmes by enquiries, last 12 months" empty="No programme enquiries yet." data={byCourse.map((c) => ({ label: c.title, n: Number(c.n) }))} />
          </Card>
          <Card title="All enquiries by status">
            <BreakdownBarChart label="All enquiries by status" empty="No enquiries yet." data={byStatus.map((s) => ({ label: labelFor(ENQUIRY_STATUSES, s.status), n: Number(s.n) }))} />
            <p className="mt-4 text-sm text-slate-600">
              Last 30 days: {Number(spam?.total ?? 0)} submissions, of which {Number(spam?.spam ?? 0)} were spam or flagged.
            </p>
          </Card>
        </div>
      )}
    </>
  );
}
