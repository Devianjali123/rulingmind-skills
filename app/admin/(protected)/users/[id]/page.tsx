import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card } from "@/components/admin/fields";
import { EditUserForm } from "@/components/admin/UserForms";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/guard";
import { formatDateTime } from "@/lib/format";
import { getAdminUser, listRoles } from "@/services/admin-users";

export const metadata: Metadata = { title: "Administrator" };

export default async function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminPage("users.manage");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const [found, roles] = await Promise.all([getAdminUser(id), listRoles()]);
  if (!found) notFound();
  const { user, roleIds } = found;
  return (
    <>
      <PageHeader
        title={user.name}
        back={{ href: "/admin/users", label: "Administrators" }}
        description={`${user.email} · ${user.status} · MFA ${user.mfa_enabled ? "on" : "off"} · last sign-in ${user.last_login_at ? formatDateTime(user.last_login_at) : "never"} · password changed ${user.password_changed_at ? formatDateTime(user.password_changed_at) : "—"}`}
      />
      <Card>
        <EditUserForm
          user={{ id: user.id, name: user.name, status: user.status, mfaEnabled: user.mfa_enabled === 1 }}
          roles={roles.map(({ id, name, slug, description }) => ({ id, name, slug, description }))}
          roleIds={roleIds}
          canGrantSuper={session.roles.includes("super_admin")}
          isSelf={user.id === session.user.id}
        />
      </Card>
    </>
  );
}
