import { getPool, query, run } from "@/lib/db";
import { PERMISSIONS, type Permission } from "@/lib/auth/permissions";
import type { AdminSession } from "@/lib/auth/session";

export const TEST_DOMAIN = "@example.test";

/**
 * Remove data created by previous test runs (reference data — roles, settings, built-in pages — is kept).
 * Custom pages and the navigation draft are test data here; the published menu is restored by the tests that change it.
 */
export async function resetTestData() {
  const [{ db }] = await query<{ db: string }>("SELECT DATABASE() AS db");
  if (!db.endsWith("_test")) throw new Error(`Refusing to reset non-test database ${db}`);
  for (const sql of [
    "DELETE FROM content_revisions",
    "DELETE FROM pages WHERE page_kind = 'custom'",
    "UPDATE site_settings SET setting_value = NULL WHERE setting_key IN ('navigation.draft', 'navigation.footer_draft')",
    "DELETE FROM course_modules",
    "DELETE FROM enquiry_notes",
    "DELETE FROM consent_records",
    "DELETE FROM enquiries",
    "DELETE FROM data_requests",
    "DELETE FROM articles",
    "DELETE FROM courses",
    "DELETE FROM course_categories",
    "DELETE FROM admin_activity_logs",
    "DELETE FROM security_events",
    "DELETE FROM sessions",
    "DELETE FROM password_reset_tokens",
    "DELETE FROM admin_user_roles",
    "DELETE FROM admin_users",
  ])
    await run(sql);
  // Shared rate-limit counts (migration 008), when that table exists.
  const [{ n }] = await query<{ n: number }>(
    "SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rate_limit_hits'"
  );
  if (Number(n)) await run("DELETE FROM rate_limit_hits");
}

/** Insert an active admin with the given role and return a matching in-memory session. */
export async function makeAdmin(role: string, name: string, extraPerms: Permission[] = []): Promise<AdminSession> {
  const email = `${name.toLowerCase().replace(/\s+/g, ".")}${TEST_DOMAIN}`;
  const res = await run("INSERT INTO admin_users (email, name, status, password_hash) VALUES (?, ?, 'active', NULL)", [email, name]);
  const id = res.insertId;
  await run("INSERT INTO admin_user_roles (admin_user_id, role_id) SELECT ?, id FROM roles WHERE slug = ?", [id, role]);
  const granted = await query<{ slug: Permission }>(
    "SELECT p.slug FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id JOIN roles r ON r.id = rp.role_id WHERE r.slug = ?",
    [role]
  );
  const perms = new Set<Permission>(role === "super_admin" ? PERMISSIONS : [...granted.map((g) => g.slug), ...extraPerms]);
  return { sessionId: `test-${id}`, mfaPending: false, user: { id, email, name, mfaEnabled: false }, roles: [role], permissions: perms } as AdminSession;
}

export async function closeDb() {
  await getPool().end();
  (globalThis as { __rmPool?: unknown }).__rmPool = undefined;
}
