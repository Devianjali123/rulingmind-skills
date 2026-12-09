import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { query, queryOne, run } from "@/lib/db";
import { isProduction } from "@/lib/env";
import { randomToken, sha256Hex } from "@/lib/auth/crypto";
import { effectivePermissions, type Permission } from "@/lib/auth/permissions";

/**
 * Database-backed admin sessions.
 * - The cookie holds a random 256-bit token; only its SHA-256 is stored.
 * - HttpOnly, SameSite=Strict, Secure (production), `__Host-` prefix in production.
 * - Idle timeout 60 min, absolute lifetime 12 h, server-side revocation.
 */
export const SESSION_COOKIE = isProduction ? "__Host-rm_admin" : "rm_admin";
export const IDLE_TIMEOUT_MS = 60 * 60 * 1000;
export const ABSOLUTE_TIMEOUT_MS = 12 * 60 * 60 * 1000;
export const MFA_PENDING_TIMEOUT_MS = 10 * 60 * 1000;

export interface AdminUserSummary {
  id: number;
  email: string;
  name: string;
  mfaEnabled: boolean;
}

export interface AdminSession {
  sessionId: string;
  mfaPending: boolean;
  user: AdminUserSummary;
  roles: string[];
  permissions: Set<Permission>;
}

export async function createSession(
  userId: number,
  opts: { mfaPending: boolean; ipHash: string | null; userAgent: string | null }
): Promise<void> {
  const token = randomToken(32);
  const lifetime = opts.mfaPending ? MFA_PENDING_TIMEOUT_MS : ABSOLUTE_TIMEOUT_MS;
  await run(
    `INSERT INTO sessions (id, admin_user_id, mfa_pending, ip_hash, user_agent, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [sha256Hex(token), userId, opts.mfaPending ? 1 : 0, opts.ipHash, opts.userAgent, new Date(Date.now() + lifetime)]
  );
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    path: "/",
    maxAge: Math.floor(lifetime / 1000),
  });
}

/** Upgrade an MFA-pending session after a successful TOTP check (rotates the token). */
export async function completeMfa(session: AdminSession, ipHash: string | null, userAgent: string | null) {
  await run("UPDATE sessions SET revoked_at = UTC_TIMESTAMP() WHERE id = ?", [session.sessionId]);
  await createSession(session.user.id, { mfaPending: false, ipHash, userAgent });
}

interface SessionRow {
  id: string;
  admin_user_id: number;
  mfa_pending: number;
  last_seen_at: Date;
  created_at: Date;
  email: string;
  name: string;
  status: string;
  mfa_enabled: number;
}

/** Current admin session (cached per request), or null. */
export const getSession = cache(async (): Promise<AdminSession | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 128) return null;
  const id = sha256Hex(token);
  const row = await queryOne<SessionRow>(
    `SELECT s.id, s.admin_user_id, s.mfa_pending, s.last_seen_at, s.created_at,
            u.email, u.name, u.status, u.mfa_enabled
       FROM sessions s JOIN admin_users u ON u.id = s.admin_user_id
      WHERE s.id = ? AND s.revoked_at IS NULL AND s.expires_at > UTC_TIMESTAMP()`,
    [id]
  );
  if (!row || row.status !== "active") return null;

  const now = Date.now();
  if (now - new Date(row.last_seen_at).getTime() > IDLE_TIMEOUT_MS) {
    await run("UPDATE sessions SET revoked_at = UTC_TIMESTAMP() WHERE id = ?", [id]);
    return null;
  }
  if (now - new Date(row.last_seen_at).getTime() > 60_000) {
    await run("UPDATE sessions SET last_seen_at = UTC_TIMESTAMP() WHERE id = ?", [id]);
  }

  const roles = (
    await query<{ slug: string }>(
      "SELECT r.slug FROM admin_user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.admin_user_id = ?",
      [row.admin_user_id]
    )
  ).map((r) => r.slug);
  const granted = (
    await query<{ slug: string }>(
      `SELECT DISTINCT p.slug FROM admin_user_roles ur
         JOIN role_permissions rp ON rp.role_id = ur.role_id
         JOIN permissions p ON p.id = rp.permission_id
        WHERE ur.admin_user_id = ?`,
      [row.admin_user_id]
    )
  ).map((r) => r.slug);

  return {
    sessionId: id,
    mfaPending: row.mfa_pending === 1,
    user: { id: row.admin_user_id, email: row.email, name: row.name, mfaEnabled: row.mfa_enabled === 1 },
    roles,
    permissions: effectivePermissions(roles, granted),
  };
});

export async function destroyCurrentSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await run("UPDATE sessions SET revoked_at = UTC_TIMESTAMP() WHERE id = ?", [sha256Hex(token)]);
  store.delete(SESSION_COOKIE);
}

export async function revokeUserSessions(userId: number, exceptSessionId?: string): Promise<void> {
  if (exceptSessionId) {
    await run(
      "UPDATE sessions SET revoked_at = UTC_TIMESTAMP() WHERE admin_user_id = ? AND revoked_at IS NULL AND id <> ?",
      [userId, exceptSessionId]
    );
  } else {
    await run("UPDATE sessions SET revoked_at = UTC_TIMESTAMP() WHERE admin_user_id = ? AND revoked_at IS NULL", [userId]);
  }
}
