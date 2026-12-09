import "server-only";
import { redirect } from "next/navigation";
import { forbidden, unauthorized } from "@/lib/api";
import { hasPermission, type Permission } from "@/lib/auth/permissions";
import { getSession, type AdminSession } from "@/lib/auth/session";
import { logSecurityEvent } from "@/lib/security/audit";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security/guards";
import { requestPath } from "@/lib/security/request";

/**
 * For admin Server Components (pages/layouts). Redirects instead of throwing.
 * `perm` may be a list — any one of them is sufficient.
 */
export async function requireAdminPage(perm?: Permission | Permission[]): Promise<AdminSession> {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  if (session.mfaPending) redirect("/admin/login/mfa");
  if (perm && !hasPermission(session.permissions, perm)) redirect("/admin/forbidden");
  return session;
}

/**
 * For admin Route Handlers: origin check (CSRF), authentication, permission
 * and per-user rate limit for state-changing requests.
 */
export async function requireAdminApi(
  req: Request,
  perm?: Permission | Permission[],
  opts: { allowMfaPending?: boolean } = {}
): Promise<AdminSession> {
  try {
    assertSameOrigin(req);
  } catch (err) {
    await logSecurityEvent("csrf_rejected", "warning", { path: requestPath(req), detail: req.headers.get("origin") ?? "no origin" });
    throw err;
  }
  const session = await getSession();
  if (!session) throw unauthorized();
  if (session.mfaPending && !opts.allowMfaPending) throw unauthorized("Multi-factor verification required");
  if (perm && !hasPermission(session.permissions, perm)) {
    await logSecurityEvent("permission_denied", "warning", {
      adminUserId: session.user.id,
      path: requestPath(req),
      detail: `needs ${Array.isArray(perm) ? perm.join("|") : perm}`,
    });
    throw forbidden();
  }
  if (req.method !== "GET" && req.method !== "HEAD") await enforceRateLimit("adminMutation", String(session.user.id));
  return session;
}

export function can(session: AdminSession, perm: Permission | Permission[]): boolean {
  return hasPermission(session.permissions, perm);
}
