import { handle, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { userCreateSchema } from "@/lib/validation/admin";
import { createAdminUser } from "@/services/admin-users";

/** POST /api/admin/users — invite an administrator; returns a one-time invitation link (shown once). */
export const POST = handle(async (req) => {
  const session = await requireAdminApi(req, "users.manage");
  const input = await readJson(req, userCreateSchema, 4096);
  return ok(await createAdminUser(input, session), 201);
});
