import { handle, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { categorySchema } from "@/lib/validation/admin";
import { createCategory } from "@/services/categories";

/** POST /api/admin/categories */
export const POST = handle(async (req) => {
  const session = await requireAdminApi(req, "categories.manage");
  const input = await readJson(req, categorySchema, 8192);
  return ok({ id: await createCategory(input, session) }, 201);
});
