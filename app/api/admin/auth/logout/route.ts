import { handle, ok } from "@/lib/api";
import { destroyCurrentSession, getSession } from "@/lib/auth/session";
import { logSecurityEvent } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/guards";

/** POST /api/admin/auth/logout */
export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const session = await getSession();
  await destroyCurrentSession();
  if (session) await logSecurityEvent("logout", "info", { adminUserId: session.user.id });
  return ok({ loggedOut: true });
});
