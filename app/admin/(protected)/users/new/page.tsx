import type { Metadata } from "next";
import { Card } from "@/components/admin/fields";
import { InviteUserForm } from "@/components/admin/UserForms";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/guard";
import { listRoles } from "@/services/admin-users";

export const metadata: Metadata = { title: "Invite administrator" };

export default async function NewUserPage() {
  const session = await requireAdminPage("users.manage");
  const roles = await listRoles();
  return (
    <>
      <PageHeader title="Invite an administrator" back={{ href: "/admin/users", label: "Administrators" }} />
      <Card>
        <InviteUserForm roles={roles.map(({ id, name, slug, description }) => ({ id, name, slug, description }))} canGrantSuper={session.roles.includes("super_admin")} />
      </Card>
    </>
  );
}
