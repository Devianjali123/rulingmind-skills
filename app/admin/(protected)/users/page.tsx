import type { Metadata } from "next";
import Link from "next/link";
import Pagination from "@/components/ui/Pagination";
import StatusLabel from "@/components/ui/StatusLabel";
import { FilterBar, FilterInput, FilterSelect, PageHeader, Table, Td, sp } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/guard";
import { formatDateTime } from "@/lib/format";
import { listAdminUsers } from "@/services/admin-users";

export const metadata: Metadata = { title: "Administrators" };

const TONE = { active: "green", invited: "gold", deactivated: "slate" } as const;

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdminPage("users.manage");
  const raw = await searchParams;
  const f = { q: sp(raw.q), status: sp(raw.status) };
  const { items, total, page, pageCount } = await listAdminUsers({ ...f, page: Number(sp(raw.page)) || 1 });
  return (
    <>
      <PageHeader
        title="Administrators"
        description="Staff accounts for this admin area."
        actions={
          <Link href="/admin/users/new" className="inline-flex h-9 items-center rounded-md bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-700">
            + Invite administrator
          </Link>
        }
      />
      <FilterBar action="/admin/users" resetHref="/admin/users">
        <FilterInput name="q" label="Name or email" value={f.q} />
        <FilterSelect name="status" label="Status" value={f.status} options={[{ value: "active", label: "Active" }, { value: "invited", label: "Invited" }, { value: "deactivated", label: "Deactivated" }]} />
      </FilterBar>
      <p className="mb-2 text-sm text-slate-600">{total} accounts</p>
      <Table head={["Name", "Roles", "Status", "MFA", "Last sign-in"]} empty={!items.length}>
        {items.map((u) => (
          <tr key={u.id}>
            <Td>
              <Link href={`/admin/users/${u.id}`} className="font-semibold text-navy-900 hover:underline">
                {u.name}
              </Link>
              <span className="block text-xs text-slate-500">{u.email}</span>
            </Td>
            <Td>{u.roles ?? "—"}</Td>
            <Td>
              <StatusLabel tone={TONE[u.status]}>{u.status}</StatusLabel>
              {u.locked_until && new Date(u.locked_until) > new Date() && <span className="ml-2 text-xs text-red-700">Locked</span>}
            </Td>
            <Td>{u.mfa_enabled ? "On" : <span className="text-amber-800">Off</span>}</Td>
            <Td className="text-slate-600">{u.last_login_at ? formatDateTime(u.last_login_at) : "Never"}</Td>
          </tr>
        ))}
      </Table>
      <Pagination page={page} pageCount={pageCount} basePath="/admin/users" params={f} />
    </>
  );
}
