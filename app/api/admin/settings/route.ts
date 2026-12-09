import { handle, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { settingsUpdateSchema } from "@/lib/validation/admin";
import { updateSettings } from "@/services/settings";

/** PUT /api/admin/settings — permission is checked per settings group. */
export const PUT = handle(async (req) => {
  const session = await requireAdminApi(req, ["settings.content", "settings.manage"]);
  const { values } = await readJson(req, settingsUpdateSchema, 64 * 1024);
  const changed = await updateSettings(values, session);
  return ok({ changed });
});
