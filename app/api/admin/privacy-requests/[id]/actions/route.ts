import { badRequest, handle, intParam, notFound, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { dataRequestActionSchema } from "@/lib/validation/admin";
import { erasePersonalData, getDataRequest, withdrawMarketingConsent } from "@/services/privacy";

type Ctx = { params: Promise<{ id: string }> };

/**
 * POST /api/admin/privacy-requests/{id}/actions — withdraw marketing consent or
 * erase personal data. The operator must re-type the data principal's email to
 * confirm (guards against acting on the wrong record).
 */
export const POST = handle<Ctx>(async (req, { params }) => {
  const session = await requireAdminApi(req, "privacy.manage");
  const id = intParam((await params).id);
  const { action, confirmEmail } = await readJson(req, dataRequestActionSchema, 2048);
  const found = await getDataRequest(id);
  if (!found) throw notFound();
  if (!found.request.email || String(found.request.email).toLowerCase() !== confirmEmail) {
    throw badRequest("The confirmation email does not match this request", { confirmEmail: "Does not match the request email" });
  }
  if (action === "withdraw_marketing") return ok({ withdrawn: await withdrawMarketingConsent(id, session) });
  return ok({ erased: await erasePersonalData(id, session) });
});
