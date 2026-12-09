import { handle, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { changePasswordSchema } from "@/lib/validation/auth";
import { changePassword } from "@/services/auth";

/** POST /api/admin/account/password — change own password (other sessions are signed out). */
export const POST = handle(async (req) => {
  const session = await requireAdminApi(req);
  const input = await readJson(req, changePasswordSchema, 4096);
  await changePassword(session, input.currentPassword, input.newPassword);
  return ok({ changed: true });
});
