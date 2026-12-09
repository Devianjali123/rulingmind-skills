import type { Metadata } from "next";
import RoleMatrix from "@/components/admin/RoleMatrix";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/guard";
import { listPermissions, listRoles } from "@/services/admin-users";

export const metadata: Metadata = { title: "Roles & permissions" };

export default async function RolesPage() {
  await requireAdminPage("roles.manage");
  const [roles, perms] = await Promise.all([listRoles(), listPermissions()]);
  return (
    <>
      <PageHeader title="Roles & permissions" description="What each role can do. Changes are logged and take effect on each user's next request." />
      <RoleMatrix roles={roles} perms={perms} />
    </>
  );
}
