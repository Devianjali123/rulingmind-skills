import type { Metadata } from "next";
import Link from "next/link";
import RevisionDecision from "@/components/admin/RevisionDecision";
import WorkflowActions from "@/components/admin/WorkflowActions";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/guard";
import { SENSITIVE_COURSE_FIELDS, availableActions } from "@/lib/content/workflow";
import { formatDateTime } from "@/lib/format";
import { getEntity, listPendingReviews, type EntityType } from "@/services/content-store";

export const metadata: Metadata = { title: "Approvals" };

const PATHS: Record<EntityType, string> = { course: "/admin/courses", article: "/admin/articles", page: "/admin/pages" };
const LABELS: Record<EntityType, string> = { course: "Course", article: "Insight", page: "Page" };
const humanise = (k: string) => k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());

function show(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (Array.isArray(v)) return v.length ? v.map((x) => (typeof x === "object" ? Object.values(x as object).filter(Boolean).join(" · ") : String(x))).join("\n") : "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  const s = String(v);
  return s.length > 600 ? `${s.slice(0, 600)}…` : s;
}

export default async function ReviewsPage() {
  const session = await requireAdminPage(["content.approve", "content.publish"]);
  const items = await listPendingReviews();
  const revisions = await Promise.all(items.filter((i) => i.kind === "revision").map(async (i) => ({ item: i, record: await getEntity(i.entity_type, i.entity_id) })));
  const inReview = items.filter((i) => i.kind === "item");
  const sensitive = new Set<string>(SENSITIVE_COURSE_FIELDS);
  const canApprove = session.permissions.has("content.approve");

  return (
    <>
      <PageHeader title="Approvals" description="Content submitted for review, and proposed changes to live content. Approval-sensitive fields are highlighted." />

      <section aria-labelledby="ir" className="mb-10">
        <h2 id="ir" className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-600">
          Awaiting review ({inReview.length})
        </h2>
        {inReview.length === 0 ? (
          <p className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-500">Nothing is waiting for review.</p>
        ) : (
          <ul className="space-y-3">
            {inReview.map((i) => (
              <li key={`${i.entity_type}-${i.entity_id}`} className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{LABELS[i.entity_type]}</p>
                  <Link href={`${PATHS[i.entity_type]}/${i.entity_id}`} className="font-semibold text-navy-900 hover:underline">
                    {i.title}
                  </Link>
                  <p className="text-xs text-slate-500">
                    Submitted by {i.submitted_by ?? "—"} · {formatDateTime(i.submitted_at)}
                  </p>
                </div>
                <div className="max-w-md">
                  <WorkflowActions type={i.entity_type} id={i.entity_id} actions={availableActions("in_review", session.permissions)} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="rv">
        <h2 id="rv" className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-600">
          Proposed changes to live content ({revisions.length})
        </h2>
        {revisions.length === 0 && <p className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-500">No proposed changes.</p>}
        <div className="space-y-6">
          {revisions.map(({ item, record }) => {
            const proposed = (record?.pendingRevision?.data ?? {}) as Record<string, unknown>;
            const changed = record?.pendingRevision?.changedFields ?? [];
            return (
              <article key={item.revision_id} className="rounded-lg border border-slate-200 bg-white shadow-sm">
                <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 p-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{LABELS[item.entity_type]} · live</p>
                    <Link href={`${PATHS[item.entity_type]}/${item.entity_id}`} className="font-semibold text-navy-900 hover:underline">
                      {item.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      Proposed by {item.submitted_by ?? "—"} · {formatDateTime(item.submitted_at)}
                    </p>
                    {(item.sensitive_fields?.length ?? 0) > 0 && (
                      <p className="mt-2 inline-block rounded bg-gold-100 px-2 py-1 text-xs font-semibold text-gold-900">
                        Changes approval-sensitive fields: {item.sensitive_fields!.map(humanise).join(", ")}
                      </p>
                    )}
                  </div>
                  {canApprove && item.revision_id && <RevisionDecision revisionId={item.revision_id} />}
                </header>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <caption className="sr-only">Changed fields</caption>
                    <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-600">
                      <tr>
                        <th scope="col" className="px-4 py-2">Field</th>
                        <th scope="col" className="px-4 py-2">Live now</th>
                        <th scope="col" className="px-4 py-2">Proposed</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {changed.map((f) => (
                        <tr key={f} className={sensitive.has(f) ? "bg-gold-50" : undefined}>
                          <th scope="row" className="whitespace-nowrap px-4 py-2 text-left font-medium text-slate-800">
                            {humanise(f)}
                            {sensitive.has(f) && <span className="ml-2 rounded bg-gold-200 px-1 text-[0.65rem] uppercase text-gold-900">Sensitive</span>}
                          </th>
                          <td className="whitespace-pre-wrap px-4 py-2 align-top text-slate-600">{show(record?.data[f])}</td>
                          <td className="whitespace-pre-wrap px-4 py-2 align-top font-medium text-navy-900">{show(proposed[f])}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
