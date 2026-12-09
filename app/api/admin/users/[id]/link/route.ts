import { z } from "zod";
import { handle, intParam, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { getAdminUser } from "@/services/admin-users";
import { createAccessLink } from "@/services/auth";
import { forbidden, notFound } from "@/lib/api";
import { query } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };
const schema = z.object({ purpose: z.enum(["invite", "reset"]) });

/** POST /api/admin/users/{id}/link — one-time invitation or password-reset link (displayed once). */
export const POST = handle<Ctx>(async (req, { params }) => {
  const session = await requireAdminApi(req, "users.manage");
  const id = intParam((await params).id);
  const { purpose } = await readJson(req, schema, 1024);
  const user = await getAdminUser(id);
  if (!user) throw notFound();
  const isSuper = (
    await query<{ n: number }>(
      "SELECT COUNT(*) AS n FROM admin_user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.admin_user_id = ? AND r.slug = 'super_admin'",
      [id]
    )
  )[0].n;
  if (Number(isSuper) > 0 && !session.roles.includes("super_admin")) throw forbidden("Only a Super Admin can do this for a Super Admin");
  return ok({ link: await createAccessLink(id, purpose, session) });
});
