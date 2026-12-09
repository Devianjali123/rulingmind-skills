import "server-only";
import { badRequest, conflict } from "@/lib/api";
import { query, queryOne, run, withTransaction } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { sendMail } from "@/lib/email";
import { decryptSecret, encryptSecret, randomToken, sha256Hex } from "@/lib/auth/crypto";
import { dummyPasswordHash, hashPassword, needsRehash, verifyPassword } from "@/lib/auth/password";
import { completeMfa, createSession, revokeUserSessions, type AdminSession } from "@/lib/auth/session";
import { generateTotpSecret, matchTotpStep, otpauthUri } from "@/lib/auth/totp";
import { logActivity, logSecurityEvent } from "@/lib/security/audit";

/** Login abuse protection: lock an account for 15 min after 5 consecutive failures. */
export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;

interface UserAuthRow {
  id: number;
  email: string;
  name: string;
  password_hash: string | null;
  status: string;
  mfa_enabled: number;
  mfa_secret_enc: string | null;
  failed_login_count: number;
  locked_until: Date | null;
}

export type LoginResult = { ok: true; mfaRequired: boolean } | { ok: false };

export async function authenticate(
  email: string,
  password: string,
  ctx: { ipHash: string | null; userAgent: string | null; path: string }
): Promise<LoginResult> {
  const user = await queryOne<UserAuthRow>("SELECT * FROM admin_users WHERE email = ?", [email]);

  if (!user) {
    await verifyPassword(password, await dummyPasswordHash()); // equalise timing
    await logSecurityEvent("login_failed", "info", { email, path: ctx.path, detail: "unknown account" });
    return { ok: false };
  }
  if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
    await verifyPassword(password, await dummyPasswordHash());
    await logSecurityEvent("login_blocked_locked", "warning", { adminUserId: user.id, path: ctx.path });
    return { ok: false };
  }
  const valid = await verifyPassword(password, user.password_hash);
  if (!valid || user.status !== "active") {
    const failures = user.failed_login_count + 1;
    if (failures >= MAX_FAILED_LOGINS) {
      await run(
        `UPDATE admin_users SET failed_login_count = 0, locked_until = UTC_TIMESTAMP() + INTERVAL ${LOCKOUT_MINUTES} MINUTE WHERE id = ?`,
        [user.id]
      );
      await logSecurityEvent("account_locked", "critical", { adminUserId: user.id, path: ctx.path, detail: `${failures} failed attempts` });
    } else {
      await run("UPDATE admin_users SET failed_login_count = ? WHERE id = ?", [failures, user.id]);
      await logSecurityEvent("login_failed", "warning", {
        adminUserId: user.id, path: ctx.path, detail: user.status !== "active" ? `account ${user.status}` : "wrong password",
      });
    }
    return { ok: false };
  }

  const rehash = user.password_hash && needsRehash(user.password_hash) ? await hashPassword(password) : null;
  await run(
    `UPDATE admin_users SET failed_login_count = 0, locked_until = NULL, last_login_at = UTC_TIMESTAMP()${rehash ? ", password_hash = ?" : ""} WHERE id = ?`,
    rehash ? [rehash, user.id] : [user.id]
  );
  const mfaRequired = user.mfa_enabled === 1 && !!user.mfa_secret_enc;
  await createSession(user.id, { mfaPending: mfaRequired, ipHash: ctx.ipHash, userAgent: ctx.userAgent });
  await logSecurityEvent(mfaRequired ? "login_password_ok_mfa_pending" : "login_success", "info", { adminUserId: user.id, path: ctx.path });
  return { ok: true, mfaRequired };
}

/** Verify a TOTP code and atomically record its time-step; a code already used (or older) is rejected. */
async function consumeTotp(userId: number, secret: string, code: string): Promise<boolean> {
  const step = matchTotpStep(secret, code);
  if (step === null) return false;
  const res = await run("UPDATE admin_users SET mfa_last_step = ? WHERE id = ? AND (mfa_last_step IS NULL OR mfa_last_step < ?)", [step, userId, step]);
  return res.affectedRows === 1;
}

export async function verifyMfaLogin(session: AdminSession, code: string, ctx: { ipHash: string | null; userAgent: string | null; path: string }) {
  const row = await queryOne<{ mfa_secret_enc: string | null }>("SELECT mfa_secret_enc FROM admin_users WHERE id = ?", [session.user.id]);
  if (!row?.mfa_secret_enc) throw badRequest("MFA is not enabled for this account");
  if (!(await consumeTotp(session.user.id, decryptSecret(row.mfa_secret_enc), code))) {
    await logSecurityEvent("mfa_failed", "warning", { adminUserId: session.user.id, path: ctx.path });
    return false;
  }
  await completeMfa(session, ctx.ipHash, ctx.userAgent);
  await logSecurityEvent("login_success", "info", { adminUserId: session.user.id, path: ctx.path, detail: "with MFA" });
  return true;
}

// ───────────── Password reset / invitations ─────────────

const TOKEN_TTL_MINUTES = { reset: 30, admin_reset: 24 * 60, invite: 72 * 60 } as const;

async function issueToken(userId: number, purpose: "reset" | "invite", ttlMinutes: number, createdBy: number | null): Promise<string> {
  const token = randomToken(32);
  await run("UPDATE password_reset_tokens SET used_at = UTC_TIMESTAMP() WHERE admin_user_id = ? AND used_at IS NULL", [userId]);
  await run(
    `INSERT INTO password_reset_tokens (admin_user_id, token_hash, purpose, expires_at, created_by)
     VALUES (?, ?, ?, UTC_TIMESTAMP() + INTERVAL ${Math.trunc(ttlMinutes)} MINUTE, ?)`,
    [userId, sha256Hex(token), purpose, createdBy]
  );
  return `${siteUrl()}/admin/reset-password?token=${encodeURIComponent(token)}`;
}

/** Self-service reset. Always behaves the same whether or not the email exists. */
export async function requestPasswordReset(email: string, path: string) {
  const user = await queryOne<{ id: number; name: string; status: string }>("SELECT id, name, status FROM admin_users WHERE email = ?", [email]);
  if (!user || user.status !== "active") {
    await logSecurityEvent("password_reset_unknown", "info", { email, path });
    return;
  }
  const link = await issueToken(user.id, "reset", TOKEN_TTL_MINUTES.reset, null);
  await sendMail({
    to: email,
    subject: "Reset your RULINGMIND Skills admin password",
    text: `Hello ${user.name},\n\nUse this link within 30 minutes to set a new password:\n${link}\n\nIf you did not ask for this, ignore this email and tell your Super Admin.\n`,
  });
  await logSecurityEvent("password_reset_requested", "info", { adminUserId: user.id, path });
}

/** Admin-generated one-time link (invite or reset), shown once to the issuing admin. */
export async function createAccessLink(userId: number, purpose: "invite" | "reset", session: AdminSession): Promise<string> {
  const user = await queryOne<{ email: string; status: string }>("SELECT email, status FROM admin_users WHERE id = ?", [userId]);
  if (!user) throw badRequest("User not found");
  if (user.status === "deactivated") throw conflict("Reactivate the user before issuing a link");
  const ttl = purpose === "invite" ? TOKEN_TTL_MINUTES.invite : TOKEN_TTL_MINUTES.admin_reset;
  const link = await issueToken(userId, purpose, ttl, session.user.id);
  await logActivity(session.user.id, `user.${purpose}_link`, `Issued a one-time ${purpose === "invite" ? "invitation" : "password reset"} link for ${user.email}`, {
    entityType: "admin_user", entityId: userId,
  });
  return link;
}

export async function resetPasswordWithToken(token: string, password: string, path: string): Promise<boolean> {
  const row = await queryOne<{ id: number; admin_user_id: number; purpose: string; status: string; email: string }>(
    `SELECT t.id, t.admin_user_id, t.purpose, u.status, u.email FROM password_reset_tokens t
       JOIN admin_users u ON u.id = t.admin_user_id
      WHERE t.token_hash = ? AND t.used_at IS NULL AND t.expires_at > UTC_TIMESTAMP()`,
    [sha256Hex(token)]
  );
  if (!row || row.status === "deactivated") {
    await logSecurityEvent("password_reset_invalid_token", "warning", { path });
    return false;
  }
  const hash = await hashPassword(password);
  await withTransaction(async (conn) => {
    await run("UPDATE password_reset_tokens SET used_at = UTC_TIMESTAMP() WHERE id = ?", [row.id], conn);
    await run(
      `UPDATE admin_users SET password_hash = ?, password_changed_at = UTC_TIMESTAMP(), failed_login_count = 0, locked_until = NULL,
              status = IF(status = 'invited', 'active', status) WHERE id = ?`,
      [hash, row.admin_user_id],
      conn
    );
    await logActivity(row.admin_user_id, row.purpose === "invite" ? "user.invite_accepted" : "user.password_reset", `Password ${row.purpose === "invite" ? "set from invitation" : "reset"}`, {
      entityType: "admin_user", entityId: row.admin_user_id, conn,
    });
  });
  await revokeUserSessions(row.admin_user_id);
  await logSecurityEvent("password_changed", "info", { adminUserId: row.admin_user_id, path, detail: row.purpose });
  return true;
}

export async function changePassword(session: AdminSession, current: string, next: string) {
  const row = await queryOne<{ password_hash: string | null }>("SELECT password_hash FROM admin_users WHERE id = ?", [session.user.id]);
  if (!(await verifyPassword(current, row?.password_hash))) {
    await logSecurityEvent("password_change_failed", "warning", { adminUserId: session.user.id });
    throw badRequest("Your current password is incorrect", { currentPassword: "Your current password is incorrect" });
  }
  await run("UPDATE admin_users SET password_hash = ?, password_changed_at = UTC_TIMESTAMP() WHERE id = ?", [await hashPassword(next), session.user.id]);
  await revokeUserSessions(session.user.id, session.sessionId);
  await logActivity(session.user.id, "user.password_change", "Changed own password", { entityType: "admin_user", entityId: session.user.id });
}

// ───────────── MFA enrolment ─────────────

export async function beginMfaSetup(session: AdminSession) {
  if (session.user.mfaEnabled) throw conflict("MFA is already enabled");
  const secret = generateTotpSecret();
  await run("UPDATE admin_users SET mfa_pending_secret_enc = ? WHERE id = ?", [encryptSecret(secret), session.user.id]);
  return { secret, uri: otpauthUri(secret, session.user.email) };
}

export async function confirmMfaSetup(session: AdminSession, code: string) {
  const row = await queryOne<{ mfa_pending_secret_enc: string | null }>("SELECT mfa_pending_secret_enc FROM admin_users WHERE id = ?", [session.user.id]);
  if (!row?.mfa_pending_secret_enc) throw badRequest("Start MFA setup first");
  const step = matchTotpStep(decryptSecret(row.mfa_pending_secret_enc), code);
  if (step === null) throw badRequest("That code is not valid. Check your device clock and try again.", { code: "Invalid code" });
  await run(
    "UPDATE admin_users SET mfa_secret_enc = mfa_pending_secret_enc, mfa_pending_secret_enc = NULL, mfa_enabled = 1, mfa_last_step = ? WHERE id = ?",
    [step, session.user.id]
  );
  await logActivity(session.user.id, "user.mfa_enabled", "Enabled multi-factor authentication", { entityType: "admin_user", entityId: session.user.id });
  await logSecurityEvent("mfa_enabled", "info", { adminUserId: session.user.id });
}

export async function disableMfa(session: AdminSession, password: string, code: string) {
  const row = await queryOne<{ password_hash: string | null; mfa_secret_enc: string | null }>(
    "SELECT password_hash, mfa_secret_enc FROM admin_users WHERE id = ?",
    [session.user.id]
  );
  if (!row?.mfa_secret_enc) throw badRequest("MFA is not enabled");
  if (!(await verifyPassword(password, row.password_hash)) || !(await consumeTotp(session.user.id, decryptSecret(row.mfa_secret_enc), code))) {
    await logSecurityEvent("mfa_disable_failed", "warning", { adminUserId: session.user.id });
    throw badRequest("Password or code is incorrect");
  }
  await run("UPDATE admin_users SET mfa_enabled = 0, mfa_secret_enc = NULL, mfa_pending_secret_enc = NULL, mfa_last_step = NULL WHERE id = ?", [session.user.id]);
  await logActivity(session.user.id, "user.mfa_disabled", "Disabled multi-factor authentication", { entityType: "admin_user", entityId: session.user.id });
  await logSecurityEvent("mfa_disabled", "warning", { adminUserId: session.user.id });
}

export async function countActiveSuperAdmins(excludeUserId?: number): Promise<number> {
  const rows = await query<{ n: number }>(
    `SELECT COUNT(DISTINCT u.id) AS n FROM admin_users u
       JOIN admin_user_roles ur ON ur.admin_user_id = u.id JOIN roles r ON r.id = ur.role_id
      WHERE r.slug = 'super_admin' AND u.status = 'active'${excludeUserId ? " AND u.id <> ?" : ""}`,
    excludeUserId ? [excludeUserId] : []
  );
  return Number(rows[0]?.n ?? 0);
}
