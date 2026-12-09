import { handle, intParam, notFound, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { workflowActionSchema } from "@/lib/validation/admin";
import { transitionEntity, type EntityType } from "@/services/content-store";

type Ctx = { params: Promise<{ type: string; id: string }> };

/** POST /api/admin/content/{type}/{id}/workflow — submit, approve, return, publish, schedule, unpublish, archive, restore. */
export const POST = handle<Ctx>(async (req, { params }) => {
  const { type, id } = await params;
  if (!["course", "article", "page"].includes(type)) throw notFound();
  const session = await requireAdminApi(req, ["content.edit", "content.approve", "content.publish"]);
  const input = await readJson(req, workflowActionSchema, 4096);
  const status = await transitionEntity(type as EntityType, intParam(id), input.action, session, input);
  return ok({ status });
});
