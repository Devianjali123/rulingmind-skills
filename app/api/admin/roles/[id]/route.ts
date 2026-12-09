import { handle, intParam, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { rolePermissionsSchema } from "@/lib/validation/admin";
import { deleteRole, setRolePermissions } from "@/services/admin-users";

type Ctx = { params: Promise<{ id: string }> };

/** PUT /api/admin/roles/{id} — replace the role's permissions. */
export const PUT = handle<Ctx>(async (req, { params }) => {
  const session = await requireAdminApi(req, "roles.manage");
  const { permissions } = await readJson(req, rolePermissionsSchema, 8192);
  await setRolePermissions(intParam((await params).id), permissions, session);
  return ok({ updated: true });
});

/** DELETE /api/admin/roles/{id} — custom roles with no users only. */
export const DELETE = handle<Ctx>(async (req, { params }) => {
  const session = await requireAdminApi(req, "roles.manage");
  await deleteRole(intParam((await params).id), session);
  return ok({ deleted: true });
});
