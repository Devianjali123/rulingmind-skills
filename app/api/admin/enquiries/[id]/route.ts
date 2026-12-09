import { handle, intParam, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { enquiryUpdateSchema } from "@/lib/validation/admin";
import { updateEnquiry } from "@/services/enquiries";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/admin/enquiries/{id} — status (enquiries.update) and assignment (enquiries.assign). */
export const PATCH = handle<Ctx>(async (req, { params }) => {
  const session = await requireAdminApi(req, "enquiries.update");
  const input = await readJson(req, enquiryUpdateSchema, 2048);
  await updateEnquiry(intParam((await params).id), input, session);
  return ok({ updated: true });
});
