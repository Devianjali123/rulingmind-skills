import { handle, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { navigationSaveSchema } from "@/lib/validation/navigation";
import { discardNavigationDraft, saveNavigation } from "@/services/navigation";

/** PUT /api/admin/navigation — save the main menu as a draft, or publish it ({ action: "publish" }). */
export const PUT = handle(async (req) => {
  const session = await requireAdminApi(req, "navigation.manage");
  const { items, action } = await readJson(req, navigationSaveSchema, 32 * 1024);
  await saveNavigation(items, action, session);
  return ok({ saved: action });
});

/** DELETE /api/admin/navigation — discard the unpublished draft (the published menu is unchanged). */
export const DELETE = handle(async (req) => {
  const session = await requireAdminApi(req, "navigation.manage");
  await discardNavigationDraft(session);
  return ok({ discarded: true });
});
