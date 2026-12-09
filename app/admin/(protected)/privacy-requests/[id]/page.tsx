import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseControls } from "@/components/admin/EnquiryControls";
import { Card } from "@/components/admin/fields";
import PrivacyActions from "@/components/admin/PrivacyActions";
import { DataRequestStatus, PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/guard";
import { formatDateTime } from "@/lib/format";
import { DATA_REQUEST_STATUSES, DATA_REQUEST_TYPES, labelFor, toOptions } from "@/lib/validation/options";
import { listActiveAdmins } from "@/services/admin-users";
import { getDataRequest } from "@/services/privacy";

export const metadata: Metadata = { title: "Privacy request" };

export default async function PrivacyRequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage("privacy.manage");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const found = await getDataRequest(id);
  if (!found) notFound();
  const { request: d, summary } = found;
  const staff = await listActiveAdmins();
  return (
    <>
      <PageHeader
        title={`Privacy request ${d.reference as string}`}
        back={{ href: "/admin/privacy-requests", label: "Privacy requests" }}
        description={
          <span className="flex flex-wrap items-center gap-3">
            <DataRequestStatus status={d.status as string} /> {labelFor(DATA_REQUEST_TYPES, d.request_type as string)} · received {formatDateTime(d.created_at as Date)}
            {d.due_at ? ` · respond by ${formatDateTime(d.due_at as Date)}` : ""}
          </span>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Card title="Request">
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="font-medium text-slate-600">Name</dt>
                <dd>{(d.name as string) ?? "Anonymised"}</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-600">Email</dt>
                <dd>{(d.email as string) ?? "Anonymised"}</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-600">Details</dt>
                <dd className="whitespace-pre-wrap">{(d.details as string) ?? "—"}</dd>
              </div>
            </dl>
          </Card>
          <Card title="Data held for this email">
            <p className="text-sm text-slate-700">
              {summary?.enquiries ?? 0} enquiries · {summary?.consents ?? 0} consent records · {summary?.marketing_active ?? 0} active marketing consents
            </p>
          </Card>
          <Card title="Actions">
            <PrivacyActions id={id} hasEmail={Boolean(d.email)} marketingActive={Number(summary?.marketing_active ?? 0)} />
          </Card>
        </div>
        <aside>
          <Card title="Handling">
            <CaseControls
              url={`/api/admin/privacy-requests/${id}`}
              status={d.status as string}
              statusOptions={toOptions(DATA_REQUEST_STATUSES)}
              assignedTo={(d.assigned_to as number) ?? null}
              staff={staff.map((s) => ({ value: String(s.id), label: s.name }))}
              canAssign
              canUpdate
              resolutionNote={(d.resolution_note as string) ?? ""}
            />
          </Card>
        </aside>
      </div>
    </>
  );
}
