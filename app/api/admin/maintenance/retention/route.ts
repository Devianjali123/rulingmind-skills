import { handle, ok } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { runRetention } from "@/services/retention";

/** POST /api/admin/maintenance/retention — run the data-retention job now. */
export const POST = handle(async (req) => {
  const session = await requireAdminApi(req, "maintenance.run");
  return ok(await runRetention(session.user.id));
});
