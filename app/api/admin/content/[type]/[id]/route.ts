import { handle, intParam, notFound, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { articleSchema, courseSchema, pageSchema } from "@/lib/validation/admin";
import { updateEntity, type EntityType } from "@/services/content-store";

type Ctx = { params: Promise<{ type: string; id: string }> };
const SCHEMAS = { course: courseSchema, article: articleSchema, page: pageSchema } as const;

/** PUT /api/admin/content/{course|article|page}/{id} — save (direct, reset-to-draft or revision, per workflow). */
export const PUT = handle<Ctx>(async (req, { params }) => {
  const { type, id } = await params;
  if (!(type in SCHEMAS)) throw notFound();
  const session = await requireAdminApi(req, ["content.edit", "content.approve"]);
  const t = type as EntityType;
  const input =
    t === "course"
      ? await readJson(req, SCHEMAS.course, 512 * 1024)
      : t === "article"
        ? await readJson(req, SCHEMAS.article, 512 * 1024)
        : await readJson(req, SCHEMAS.page, 512 * 1024);
  const outcome = await updateEntity(t, intParam(id), input, session);
  return ok({ outcome });
});
