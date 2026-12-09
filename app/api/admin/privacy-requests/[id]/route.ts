import { handle, intParam, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { dataRequestUpdateSchema } from "@/lib/validation/admin";
import { updateDataRequest } from "@/services/privacy";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/admin/privacy-requests/{id} */
export const PATCH = handle<Ctx>(async (req, { params }) => {
  const session = await requireAdminApi(req, "privacy.manage");
  const input = await readJson(req, dataRequestUpdateSchema, 16 * 1024);
  await updateDataRequest(intParam((await params).id), input, session);
  return ok({ updated: true });
});
