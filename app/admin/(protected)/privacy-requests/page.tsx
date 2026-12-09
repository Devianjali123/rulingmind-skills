import type { Metadata } from "next";
import Link from "next/link";
import Pagination from "@/components/ui/Pagination";
import { DataRequestStatus, FilterBar, FilterSelect, PageHeader, Table, Td, sp } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/guard";
import { formatDateTime } from "@/lib/format";
import { DATA_REQUEST_STATUSES, DATA_REQUEST_TYPES, labelFor, toOptions } from "@/lib/validation/options";
import { listDataRequests } from "@/services/privacy";

export const metadata: Metadata = { title: "Privacy requests" };

export default async function PrivacyRequestsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdminPage("privacy.manage");
  const raw = await searchParams;
  const f = { status: sp(raw.status), type: sp(raw.type) };
  const { items, total, page, pageCount } = await listDataRequests({ ...f, page: Number(sp(raw.page)) || 1 });
  return (
    <>
      <PageHeader
        title="Privacy requests"
        description="Access, correction, erasure, consent withdrawal, nomination and grievance requests. Target response dates are set from the configured policy and must be confirmed by legal review."
      />
      <FilterBar action="/admin/privacy-requests" resetHref="/admin/privacy-requests">
        <FilterSelect name="status" label="Status" value={f.status} options={toOptions(DATA_REQUEST_STATUSES)} />
        <FilterSelect name="type" label="Type" value={f.type} options={toOptions(DATA_REQUEST_TYPES)} />
      </FilterBar>
      <p className="mb-2 text-sm text-slate-600">{total} requests</p>
      <Table head={["Reference", "Type", "Requester", "Status", "Respond by", "Received"]} empty={!items.length}>
        {items.map((d) => {
          const open = !["completed", "rejected"].includes(d.status);
          const overdue = open && Boolean(d.is_overdue);
          return (
            <tr key={d.id}>
              <Td>
                <Link href={`/admin/privacy-requests/${d.id}`} className="font-mono font-semibold text-navy-900 hover:underline">
                  {d.reference}
                </Link>
              </Td>
              <Td>{labelFor(DATA_REQUEST_TYPES, d.request_type)}</Td>
              <Td>{d.name ?? <span className="text-slate-400">Anonymised</span>}</Td>
              <Td>
                <DataRequestStatus status={d.status} />
              </Td>
              <Td className={overdue ? "font-semibold text-red-700" : "text-slate-600"}>
                {d.due_at ? formatDateTime(d.due_at) : "—"}
                {overdue && " (overdue)"}
              </Td>
              <Td className="whitespace-nowrap text-slate-600">{formatDateTime(d.created_at)}</Td>
            </tr>
          );
        })}
      </Table>
      <Pagination page={page} pageCount={pageCount} basePath="/admin/privacy-requests" params={f} />
    </>
  );
}
