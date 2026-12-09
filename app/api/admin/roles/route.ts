import { handle, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { roleCreateSchema } from "@/lib/validation/admin";
import { createRole } from "@/services/admin-users";

/** POST /api/admin/roles — create a custom role (no permissions until granted). */
export const POST = handle(async (req) => {
  const session = await requireAdminApi(req, "roles.manage");
  const input = await readJson(req, roleCreateSchema, 4096);
  return ok({ id: await createRole(input, session) }, 201);
});
