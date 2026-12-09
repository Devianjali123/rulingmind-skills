import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/admin/fields";
import { CaseControls, NoteForm } from "@/components/admin/EnquiryControls";
import { EnquiryStatus, PageHeader } from "@/components/admin/ui";
import { can, requireAdminPage } from "@/lib/auth/guard";
import { formatDateTime } from "@/lib/format";
import { ENQUIRY_FORM_TYPES, ENQUIRY_STATUSES, ENQUIRY_STATUS_CHOICES, labelFor } from "@/lib/validation/options";
import { listEntityHistory } from "@/services/content-store";
import { getEnquiry, listAssignableStaff } from "@/services/enquiries";

export const metadata: Metadata = { title: "Enquiry" };

const humanise = (k: string) => k.replace(/([A-Z])/g, " $1").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export default async function EnquiryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminPage(["enquiries.view_all", "enquiries.view_assigned"]);
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const found = await getEnquiry(id, session);
  if (!found) notFound();
  const { enquiry: e, notes, consents } = found;
  const canAssign = can(session, "enquiries.assign");
  const [staff, history] = await Promise.all([canAssign ? listAssignableStaff() : Promise.resolve([]), listEntityHistory("enquiry", id)]);
  const statusOptions = [...ENQUIRY_STATUS_CHOICES, ...(e.status === "responded" ? (["responded"] as const) : [])].map((k) => ({ value: k, label: ENQUIRY_STATUSES[k] }));
  const details = (typeof e.details === "string" ? JSON.parse(e.details) : e.details) as Record<string, unknown> | null;
  const row = (label: string, value: React.ReactNode) =>
    value ? (
      <div className="grid gap-1 py-2 sm:grid-cols-[12rem_1fr]">
        <dt className="text-sm font-medium text-slate-600">{label}</dt>
        <dd className="whitespace-pre-wrap text-sm text-slate-900">{value}</dd>
      </div>
    ) : null;

  return (
    <>
      <PageHeader
        title={`Enquiry ${e.reference as string}`}
        back={{ href: "/admin/enquiries", label: "Enquiries" }}
        description={
          <span className="flex flex-wrap items-center gap-3">
            <EnquiryStatus status={e.status as string} /> {labelFor(ENQUIRY_FORM_TYPES, e.enquiry_type as string)} · received {formatDateTime(e.created_at as Date)}
          </span>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          {e.anonymised_at ? (
            <Card>
              <p className="text-sm text-slate-600">Personal data in this enquiry was anonymised on {formatDateTime(e.anonymised_at as Date)}.</p>
            </Card>
          ) : null}
          {e.spam_suspected === 1 && (
            <p className="rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-900">Flagged as possible spam (submitted unusually fast or failed a bot check). Review before responding.</p>
          )}
          <Card title="Contact">
            <dl className="divide-y divide-slate-100">
              {row("Name", e.name as string)}
              {row("Email", e.email ? <a href={`mailto:${e.email}`} className="text-navy-800 underline">{e.email as string}</a> : null)}
              {row("Phone", e.phone as string)}
              {row("Organisation", e.organisation as string)}
              {row(
                "Programme",
                e.course_title ? (
                  <Link href={`/courses/${e.course_slug}`} target="_blank" className="text-navy-800 underline">
                    {e.course_title as string}
                  </Link>
                ) : null
              )}
              {row("Message", e.message as string)}
            </dl>
          </Card>
          {details && Object.keys(details).length > 0 && (
            <Card title="Form details">
              <dl className="divide-y divide-slate-100">
                {Object.entries(details).map(([k, v]) => (
                  <div key={k}>{row(humanise(k), Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v ?? ""))}</div>
                ))}
              </dl>
            </Card>
          )}
          <Card title="Internal notes">
            {notes.length === 0 ? (
              <p className="mb-4 text-sm text-slate-500">No notes yet.</p>
            ) : (
              <ol className="mb-5 space-y-3">
                {notes.map((n) => (
                  <li key={n.id} className="rounded-md bg-slate-50 p-3 text-sm">
                    <p className="whitespace-pre-wrap text-slate-900">{n.note}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {n.author ?? "—"} · {formatDateTime(n.created_at)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
            {can(session, "enquiries.update") && <NoteForm url={`/api/admin/enquiries/${id}/notes`} />}
          </Card>
        </div>
        <aside className="space-y-6">
          <Card title="Handling">
            <CaseControls
              url={`/api/admin/enquiries/${id}`}
              status={e.status as string}
              statusOptions={statusOptions}
              followUpAt={(e.follow_up_at as string | null) ?? null}
              assignedTo={(e.assigned_to as number) ?? null}
              staff={staff.map((s) => ({ value: String(s.id), label: s.name }))}
              canAssign={canAssign}
              canUpdate={can(session, "enquiries.update")}
            />
            {!canAssign && <p className="mt-3 text-sm text-slate-600">Assigned to: {(e.assigned_name as string) ?? "—"}</p>}
          </Card>
          <Card title="History">
            {history.length === 0 ? (
              <p className="text-sm text-slate-500">No changes recorded yet.</p>
            ) : (
              <ol className="space-y-3 border-l-2 border-slate-200 pl-4 text-sm">
                {history.map((h) => (
                  <li key={h.id} className="relative">
                    <span aria-hidden="true" className="absolute -left-[1.4rem] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-navy-600" />
                    <span className="text-slate-900">{h.summary}</span>
                    <span className="block text-xs text-slate-500">
                      {h.admin_name ?? "System"} · {formatDateTime(h.created_at)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          <Card title="Consent record">
            <ul className="space-y-2 text-sm">
              {consents.length === 0 && <li className="text-slate-500">No consent records.</li>}
              {consents.map((c, i) => (
                <li key={i}>
                  <span className="font-medium">{c.purpose === "marketing" ? "Marketing updates" : "Respond to enquiry"}</span>: {c.granted ? "given" : "not given"}
                  <span className="block text-xs text-slate-500">
                    Notice {c.notice_version} · {formatDateTime(c.created_at)}
                    {c.withdrawn_at && ` · withdrawn ${formatDateTime(c.withdrawn_at)}`}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-slate-500">Only contact this person for marketing if marketing consent is given and not withdrawn.</p>
          </Card>
          <Card title="Source">
            <p className="text-sm text-slate-700">Page: {(e.source_path as string) ?? "—"}</p>
          </Card>
        </aside>
      </div>
    </>
  );
}
