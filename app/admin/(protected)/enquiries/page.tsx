import type { Metadata } from "next";
import Link from "next/link";
import Pagination from "@/components/ui/Pagination";
import { EnquiryStatus, FilterBar, FilterInput, FilterSelect, PageHeader, Table, Td, sp } from "@/components/admin/ui";
import { can, requireAdminPage } from "@/lib/auth/guard";
import { formatDate, formatDateTime } from "@/lib/format";
import { ENQUIRY_FORM_TYPES, ENQUIRY_STATUSES, labelFor, toOptions } from "@/lib/validation/options";
import { listAssignableStaff, listEnquiries } from "@/services/enquiries";

export const metadata: Metadata = { title: "Enquiries" };

export default async function EnquiriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireAdminPage(["enquiries.view_all", "enquiries.view_assigned"]);
  const raw = await searchParams;
  const f = { type: sp(raw.type), status: sp(raw.status), assigned: sp(raw.assigned), q: sp(raw.q), from: sp(raw.from), to: sp(raw.to), followUp: sp(raw.followUp) };
  const page = Math.max(1, Number(sp(raw.page)) || 1);
  const viewAll = can(session, "enquiries.view_all");
  const [{ items, total, pageCount, page: current }, staff] = await Promise.all([listEnquiries(session, { ...f, page }), viewAll ? listAssignableStaff() : Promise.resolve([])]);
  const today = new Date().toISOString().slice(0, 10);
  const exportQs = new URLSearchParams(Object.entries(f).filter((e): e is [string, string] => Boolean(e[1]))).toString();

  return (
    <>
      <PageHeader
        title="Enquiries"
        description={viewAll ? "All enquiries from the website forms. Spam is hidden unless you filter for it." : "Enquiries assigned to you."}
        actions={
          can(session, "enquiries.export") && (
            <a href={`/api/admin/enquiries/export${exportQs ? `?${exportQs}` : ""}`} className="inline-flex h-9 items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50">
              Export CSV
            </a>
          )
        }
      />
      <FilterBar action="/admin/enquiries" resetHref="/admin/enquiries">
        <FilterInput name="q" label="Reference, name, email or organisation" value={f.q} />
        <FilterSelect name="type" label="Type" value={f.type} options={toOptions(ENQUIRY_FORM_TYPES)} />
        <FilterSelect name="status" label="Status" value={f.status} options={[...toOptions(ENQUIRY_STATUSES), { value: "all", label: "All including spam" }]} />
        {viewAll && (
          <FilterSelect
            name="assigned"
            label="Assigned"
            value={f.assigned}
            options={[{ value: "me", label: "Me" }, { value: "unassigned", label: "Unassigned" }, ...staff.map((s) => ({ value: String(s.id), label: s.name }))]}
          />
        )}
        <FilterSelect name="followUp" label="Follow-up" value={f.followUp} options={[{ value: "due", label: "Due today or overdue" }]} />
        <FilterInput name="from" label="From" type="date" value={f.from} />
        <FilterInput name="to" label="To" type="date" value={f.to} />
      </FilterBar>
      <p className="mb-2 text-sm text-slate-600" aria-live="polite">
        {total} {total === 1 ? "enquiry" : "enquiries"}
      </p>
      <Table head={["Reference", "Type", "From", "Status", "Assigned", "Follow-up", "Received"]} empty={!items.length}>
        {items.map((e) => (
          <tr key={e.id}>
            <Td>
              <Link href={`/admin/enquiries/${e.id}`} className="font-mono font-semibold text-navy-900 hover:underline">
                {e.reference}
              </Link>
              {e.spam_suspected === 1 && <span className="ml-2 text-xs font-semibold text-red-700">Possible spam</span>}
            </Td>
            <Td>{labelFor(ENQUIRY_FORM_TYPES, e.enquiry_type)}</Td>
            <Td>
              {e.name ?? <span className="text-slate-400">Anonymised</span>}
              {e.organisation && <span className="block text-xs text-slate-500">{e.organisation}</span>}
            </Td>
            <Td>
              <EnquiryStatus status={e.status} />
            </Td>
            <Td>{e.assigned_name ?? <span className="text-slate-400">—</span>}</Td>
            <Td className="whitespace-nowrap">
              {e.follow_up_at ? (
                <span className={e.follow_up_at <= today && !["closed", "converted", "spam"].includes(e.status) ? "font-semibold text-red-700" : "text-slate-600"}>{formatDate(e.follow_up_at)}</span>
              ) : (
                <span className="text-slate-400">—</span>
              )}
            </Td>
            <Td className="whitespace-nowrap text-slate-600">{formatDateTime(e.created_at)}</Td>
          </tr>
        ))}
      </Table>
      <Pagination page={current} pageCount={pageCount} basePath="/admin/enquiries" params={f} />
    </>
  );
}
