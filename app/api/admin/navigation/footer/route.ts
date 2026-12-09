import { handle, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { footerSaveSchema } from "@/lib/validation/navigation";
import { discardFooterDraft, saveFooterMenu } from "@/services/navigation";

/** PUT /api/admin/navigation/footer — save the footer menu as a draft, or publish it ({ action: "publish" }). */
export const PUT = handle(async (req) => {
  const session = await requireAdminApi(req, "navigation.manage");
  const { items, action } = await readJson(req, footerSaveSchema, 32 * 1024);
  await saveFooterMenu(items, action, session);
  return ok({ saved: action });
});

/** DELETE /api/admin/navigation/footer — discard the unpublished footer draft (the published footer is unchanged). */
export const DELETE = handle(async (req) => {
  const session = await requireAdminApi(req, "navigation.manage");
  await discardFooterDraft(session);
  return ok({ discarded: true });
});
