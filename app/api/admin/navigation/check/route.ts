import { handle, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { navigationSchema } from "@/lib/validation/navigation";
import { checkNavigationLinks } from "@/services/navigation";
import { getPublicSettings } from "@/services/settings";

/** POST /api/admin/navigation/check — status of each menu link (published, unpublished, missing). Read-only. */
export const POST = handle(async (req) => {
  await requireAdminApi(req, "navigation.manage");
  const { items } = await readJson(req, navigationSchema, 32 * 1024);
  const settings = await getPublicSettings();
  return ok({ links: await checkNavigationLinks(items, settings) });
});
