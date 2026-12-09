import type { Metadata } from "next";
import Link from "next/link";
import Pagination from "@/components/ui/Pagination";
import StatusLabel from "@/components/ui/StatusLabel";
import { FilterBar, FilterInput, FilterSelect, PageHeader, Table, Td, sp } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/guard";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { listActivity, listSecurityEvents } from "@/services/reports";

export const metadata: Metadata = { title: "Audit & security logs" };

const SEV = { info: "slate", warning: "amber", critical: "red" } as const;

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdminPage("audit.view");
  const raw = await searchParams;
  const tab = sp(raw.tab) === "security" ? "security" : "activity";
  const page = Number(sp(raw.page)) || 1;
  const tabCls = (active: boolean) => cn("rounded-t-md border-b-2 px-4 py-2 text-sm font-semibold", active ? "border-gold-500 text-navy-900" : "border-transparent text-slate-500 hover:text-navy-900");

  return (
    <>
      <PageHeader title="Audit & security logs" description="Who changed what, and security-relevant events. Logs are kept for the configured retention period (at least 12 months)." />
      <nav aria-label="Log type" className="mb-4 flex gap-2 border-b border-slate-200">
        <Link href="/admin/audit" aria-current={tab === "activity" ? "page" : undefined} className={tabCls(tab === "activity")}>
          Admin activity
        </Link>
        <Link href="/admin/audit?tab=security" aria-current={tab === "security" ? "page" : undefined} className={tabCls(tab === "security")}>
          Security events
        </Link>
      </nav>
      {tab === "activity" ? <Activity q={sp(raw.q)} action={sp(raw.action)} page={page} /> : <Security severity={sp(raw.severity)} type={sp(raw.type)} page={page} />}
    </>
  );
}

async function Activity({ q, action, page }: { q?: string; action?: string; page: number }) {
  const { items, total, pageCount, page: current } = await listActivity({ q, action, page });
  return (
    <>
      <FilterBar action="/admin/audit" resetHref="/admin/audit">
        <FilterInput name="q" label="Search summary" value={q} />
        <FilterInput name="action" label="Action starts with" value={action} placeholder="e.g. course." />
      </FilterBar>
      <p className="mb-2 text-sm text-slate-600">{total} entries</p>
      <Table head={["When", "Who", "Action", "Summary"]} empty={!items.length}>
        {items.map((a) => (
          <tr key={a.id}>
            <Td className="whitespace-nowrap text-slate-600">{formatDateTime(a.created_at)}</Td>
            <Td>{a.admin_name ?? "System"}</Td>
            <Td className="font-mono text-xs">{a.action}</Td>
            <Td>{a.summary}</Td>
          </tr>
        ))}
      </Table>
      <Pagination page={current} pageCount={pageCount} basePath="/admin/audit" params={{ q, action }} />
    </>
  );
}

async function Security({ severity, type, page }: { severity?: string; type?: string; page: number }) {
  const { items, total, pageCount, page: current } = await listSecurityEvents({ severity, type, page });
  return (
    <>
      <FilterBar action="/admin/audit" resetHref="/admin/audit?tab=security">
        <input type="hidden" name="tab" value="security" />
        <FilterSelect name="severity" label="Severity" value={severity} options={[{ value: "info", label: "Info" }, { value: "warning", label: "Warning" }, { value: "critical", label: "Critical" }]} />
        <FilterInput name="type" label="Event type" value={type} placeholder="e.g. login_failed" />
      </FilterBar>
      <p className="mb-2 text-sm text-slate-600">{total} events</p>
      <Table head={["When", "Severity", "Event", "User", "Path", "Detail"]} empty={!items.length}>
        {items.map((e) => (
          <tr key={e.id}>
            <Td className="whitespace-nowrap text-slate-600">{formatDateTime(e.created_at)}</Td>
            <Td>
              <StatusLabel tone={SEV[e.severity as keyof typeof SEV] ?? "slate"}>{e.severity}</StatusLabel>
            </Td>
            <Td className="font-mono text-xs">{e.event_type}</Td>
            <Td>{e.admin_name ?? "—"}</Td>
            <Td className="font-mono text-xs">{e.path ?? "—"}</Td>
            <Td className="max-w-xs break-words text-xs text-slate-600">{e.detail ?? ""}</Td>
          </tr>
        ))}
      </Table>
      <Pagination page={current} pageCount={pageCount} basePath="/admin/audit" params={{ tab: "security", severity, type }} />
    </>
  );
}
