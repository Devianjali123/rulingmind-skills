import { ApiError, badRequest, handle, ok } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from "@/lib/security/upload";
import { mediaMetaSchema } from "@/lib/validation/admin";
import { saveUpload } from "@/services/media";

/** POST /api/admin/media — multipart image upload (validated by magic bytes, max 4 MB to fit Vercel's request limit). */
export const POST = handle(async (req) => {
  const session = await requireAdminApi(req, "media.manage");
  if (Number(req.headers.get("content-length") || 0) > MAX_UPLOAD_BYTES + 64 * 1024) {
    throw new ApiError(413, "payload_too_large", `Images must be ${MAX_UPLOAD_LABEL} or smaller`);
  }
  if (!(req.headers.get("content-type") || "").startsWith("multipart/form-data")) throw badRequest("Expected a file upload");
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw badRequest("Choose an image to upload", { file: "Choose an image" });
  const meta = mediaMetaSchema.parse({ altText: form.get("altText") ?? "", usageRights: form.get("usageRights") ?? "" });
  return ok(await saveUpload(file, meta, session), 201);
});
