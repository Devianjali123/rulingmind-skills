import { handle, notFound, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { articleSchema, courseSchema, pageSchema } from "@/lib/validation/admin";
import { createEntity } from "@/services/content-store";

type Ctx = { params: Promise<{ type: string }> };

/** POST /api/admin/content/{course|article|page} — create a draft (pages: custom pages only). */
export const POST = handle<Ctx>(async (req, { params }) => {
  const { type } = await params;
  if (type !== "course" && type !== "article" && type !== "page") throw notFound();
  const session = await requireAdminApi(req, "content.edit");
  const input =
    type === "course"
      ? await readJson(req, courseSchema, 256 * 1024)
      : type === "article"
        ? await readJson(req, articleSchema, 512 * 1024)
        : await readJson(req, pageSchema, 512 * 1024);
  const id = await createEntity(type, input, session);
  return ok({ id }, 201);
});
