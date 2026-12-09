import { handle, intParam, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { userUpdateSchema } from "@/lib/validation/admin";
import { updateAdminUser } from "@/services/admin-users";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/admin/users/{id} — name, activation/deactivation, roles, MFA reset. */
export const PATCH = handle<Ctx>(async (req, { params }) => {
  const session = await requireAdminApi(req, "users.manage");
  const input = await readJson(req, userUpdateSchema, 4096);
  await updateAdminUser(intParam((await params).id), input, session);
  return ok({ updated: true });
});
