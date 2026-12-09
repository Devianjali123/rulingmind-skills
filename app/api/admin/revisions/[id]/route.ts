import { handle, intParam, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { revisionDecisionSchema } from "@/lib/validation/admin";
import { decideRevision } from "@/services/content-store";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/admin/revisions/{id} — approve or reject proposed changes to live content. */
export const POST = handle<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const session = await requireAdminApi(req, "content.approve");
  const { decision, comment } = await readJson(req, revisionDecisionSchema, 4096);
  await decideRevision(intParam(id), decision, session, comment);
  return ok({ decision });
});
