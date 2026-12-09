import { handle, intParam, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { mediaMetaSchema } from "@/lib/validation/admin";
import { deleteMedia, updateMediaMeta } from "@/services/media";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/admin/media/{id} — alt text and usage-rights note. */
export const PATCH = handle<Ctx>(async (req, { params }) => {
  const session = await requireAdminApi(req, "media.manage");
  const meta = await readJson(req, mediaMetaSchema, 4096);
  await updateMediaMeta(intParam((await params).id), meta, session);
  return ok({ updated: true });
});

/** DELETE /api/admin/media/{id} — refused while the image is in use. */
export const DELETE = handle<Ctx>(async (req, { params }) => {
  const session = await requireAdminApi(req, "media.manage");
  await deleteMedia(intParam((await params).id), session);
  return ok({ deleted: true });
});
