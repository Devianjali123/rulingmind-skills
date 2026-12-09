import { handle, intParam, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { noteSchema } from "@/lib/validation/admin";
import { addEnquiryNote } from "@/services/enquiries";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/admin/enquiries/{id}/notes — internal note (never shown to the enquirer). */
export const POST = handle<Ctx>(async (req, { params }) => {
  const session = await requireAdminApi(req, "enquiries.update");
  const { note } = await readJson(req, noteSchema, 16 * 1024);
  await addEnquiryNote(intParam((await params).id), note, session);
  return ok({ added: true }, 201);
});
