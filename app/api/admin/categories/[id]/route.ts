import { handle, intParam, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { categorySchema } from "@/lib/validation/admin";
import { deleteCategory, updateCategory } from "@/services/categories";

type Ctx = { params: Promise<{ id: string }> };

/** PUT /api/admin/categories/{id} */
export const PUT = handle<Ctx>(async (req, { params }) => {
  const session = await requireAdminApi(req, "categories.manage");
  const input = await readJson(req, categorySchema, 8192);
  await updateCategory(intParam((await params).id), input, session);
  return ok({ updated: true });
});

/** DELETE /api/admin/categories/{id} — only when no courses use it. */
export const DELETE = handle<Ctx>(async (req, { params }) => {
  const session = await requireAdminApi(req, "categories.manage");
  await deleteCategory(intParam((await params).id), session);
  return ok({ deleted: true });
});
