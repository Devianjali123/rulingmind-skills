import "server-only";
import { badRequest, conflict, forbidden, notFound } from "@/lib/api";
import { isDuplicateKeyError, limitClause, likeContains, placeholders, query, queryOne, run, withTransaction } from "@/lib/db";
import type { AdminSession } from "@/lib/auth/session";
import { revokeUserSessions } from "@/lib/auth/session";
import { PERMISSIONS, type Permission } from "@/lib/auth/permissions";
import { logActivity, logSecurityEvent } from "@/lib/security/audit";
import { countActiveSuperAdmins, createAccessLink } from "@/services/auth";

export interface AdminUserListItem {
  id: number;
  email: string;
  name: string;
  status: "invited" | "active" | "deactivated";
  mfa_enabled: number;
  last_login_at: Date | null;
  locked_until: Date | null;
  created_at: Date;
  roles: string | null;
}

export async function listAdminUsers(f: { q?: string; status?: string; page?: number }, pageSize = 25) {
  const where: string[] = [];
  const params: string[] = [];
  if (f.q) {
    where.push("(u.name LIKE ? OR u.email LIKE ?)");
    params.push(likeContains(f.q), likeContains(f.q));
  }
  if (f.status && ["invited", "active", "deactivated"].includes(f.status)) {
    where.push("u.status = ?");
    params.push(f.status);
  }
  const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const [{ n }] = await query<{ n: number }>(`SELECT COUNT(*) AS n FROM admin_users u ${w}`, params);
  const total = Number(n);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, f.page ?? 1), pageCount);
  const items = await query<AdminUserListItem>(
    `SELECT u.id, u.email, u.name, u.status, u.mfa_enabled, u.last_login_at, u.locked_until, u.created_at,
            GROUP_CONCAT(r.name ORDER BY r.name SEPARATOR ', ') AS roles
       FROM admin_users u
       LEFT JOIN admin_user_roles ur ON ur.admin_user_id = u.id LEFT JOIN roles r ON r.id = ur.role_id
       ${w} GROUP BY u.id ORDER BY u.status = 'deactivated', u.name ${limitClause(pageSize, (page - 1) * pageSize)}`,
    params
  );
  return { items, total, page, pageCount };
}

export async function getAdminUser(id: number) {
  const user = await queryOne<AdminUserListItem & { password_changed_at: Date | null }>(
    "SELECT id, email, name, status, mfa_enabled, last_login_at, locked_until, created_at, password_changed_at FROM admin_users WHERE id = ?",
    [id]
  );
  if (!user) return null;
  const roleIds = (await query<{ role_id: number }>("SELECT role_id FROM admin_user_roles WHERE admin_user_id = ?", [id])).map((r) => r.role_id);
  return { user, roleIds };
}

async function roleSlugs(roleIds: number[]): Promise<string[]> {
  if (!roleIds.length) return [];
  const rows = await query<{ id: number; slug: string }>(`SELECT id, slug FROM roles WHERE id IN (${placeholders(roleIds.length)})`, roleIds);
  if (rows.length !== new Set(roleIds).size) throw badRequest("Unknown role selected");
  return rows.map((r) => r.slug);
}

/** Only a Super Admin may grant the Super Admin role or modify a Super Admin account. */
function assertCanTouchSuperAdmin(session: AdminSession, involvesSuperAdmin: boolean) {
  if (involvesSuperAdmin && !session.roles.includes("super_admin")) throw forbidden("Only a Super Admin can manage Super Admin accounts");
}

export async function createAdminUser(input: { email: string; name: string; roleIds: number[] }, session: AdminSession) {
  const slugs = await roleSlugs(input.roleIds);
  assertCanTouchSuperAdmin(session, slugs.includes("super_admin"));
  let id: number;
  try {
    id = await withTransaction(async (conn) => {
      const res = await run("INSERT INTO admin_users (email, name, status, created_by) VALUES (?, ?, 'invited', ?)", [input.email, input.name, session.user.id], conn);
      for (const rid of new Set(input.roleIds)) {
        await run("INSERT INTO admin_user_roles (admin_user_id, role_id, assigned_by) VALUES (?, ?, ?)", [res.insertId, rid, session.user.id], conn);
      }
      await logActivity(session.user.id, "user.create", `Invited administrator ${input.email} (${slugs.join(", ")})`, {
        entityType: "admin_user", entityId: res.insertId, conn,
      });
      return res.insertId;
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) throw conflict("An administrator with that email already exists");
    throw err;
  }
  const inviteLink = await createAccessLink(id, "invite", session);
  return { id, inviteLink };
}

export async function updateAdminUser(
  id: number,
  input: { name?: string; status?: "active" | "deactivated"; roleIds?: number[]; resetMfa?: boolean },
  session: AdminSession
) {
  const existing = await getAdminUser(id);
  if (!existing) throw notFound();
  const currentSlugs = await roleSlugs(existing.roleIds);
  const newSlugs = input.roleIds ? await roleSlugs(input.roleIds) : currentSlugs;
  assertCanTouchSuperAdmin(session, currentSlugs.includes("super_admin") || newSlugs.includes("super_admin"));

  if (id === session.user.id && input.status === "deactivated") throw badRequest("You cannot deactivate your own account");
  if (id === session.user.id && input.roleIds && !newSlugs.includes("super_admin") && currentSlugs.includes("super_admin"))
    throw badRequest("You cannot remove your own Super Admin role");

  const losesSuperAdmin =
    currentSlugs.includes("super_admin") &&
    existing.user.status === "active" &&
    (input.status === "deactivated" || !newSlugs.includes("super_admin"));
  if (losesSuperAdmin && (await countActiveSuperAdmins(id)) === 0) throw conflict("At least one active Super Admin must remain");

  const changes: string[] = [];
  await withTransaction(async (conn) => {
    if (input.name && input.name !== existing.user.name) {
      await run("UPDATE admin_users SET name = ? WHERE id = ?", [input.name, id], conn);
      changes.push("name");
    }
    if (input.status && input.status !== existing.user.status) {
      if (input.status === "deactivated") {
        await run("UPDATE admin_users SET status = 'deactivated', deactivated_at = UTC_TIMESTAMP() WHERE id = ?", [id], conn);
      } else {
        await run(
          "UPDATE admin_users SET status = IF(password_hash IS NULL, 'invited', 'active'), deactivated_at = NULL, failed_login_count = 0, locked_until = NULL WHERE id = ?",
          [id],
          conn
        );
      }
      changes.push(`status→${input.status}`);
    }
    if (input.roleIds) {
      await run("DELETE FROM admin_user_roles WHERE admin_user_id = ?", [id], conn);
      for (const rid of new Set(input.roleIds)) {
        await run("INSERT INTO admin_user_roles (admin_user_id, role_id, assigned_by) VALUES (?, ?, ?)", [id, rid, session.user.id], conn);
      }
      if (newSlugs.slice().sort().join() !== currentSlugs.slice().sort().join()) changes.push(`roles→${newSlugs.join(",")}`);
    }
    if (input.resetMfa) {
      await run("UPDATE admin_users SET mfa_enabled = 0, mfa_secret_enc = NULL, mfa_pending_secret_enc = NULL, mfa_last_step = NULL WHERE id = ?", [id], conn);
      changes.push("mfa reset");
    }
    if (changes.length) {
      await logActivity(session.user.id, "user.update", `Updated administrator ${existing.user.email}: ${changes.join("; ")}`, {
        entityType: "admin_user", entityId: id, metadata: { changes }, conn,
      });
    }
  });
  if (input.status === "deactivated" || input.roleIds || input.resetMfa) {
    await revokeUserSessions(id);
    await logSecurityEvent("admin_access_changed", "info", { adminUserId: id, detail: changes.join("; ") });
  }
}

// ───────────── Roles & permissions ─────────────

export interface RoleWithPermissions {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  is_system: number;
  user_count: number;
  permissions: Permission[];
}

export async function listRoles(): Promise<RoleWithPermissions[]> {
  const roles = await query<Omit<RoleWithPermissions, "permissions">>(
    `SELECT r.id, r.slug, r.name, r.description, r.is_system,
            (SELECT COUNT(*) FROM admin_user_roles ur WHERE ur.role_id = r.id) AS user_count
       FROM roles r ORDER BY r.is_system DESC, r.id`
  );
  const grants = await query<{ role_id: number; slug: Permission }>(
    "SELECT rp.role_id, p.slug FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id"
  );
  return roles.map((r) => ({
    ...r,
    permissions: r.slug === "super_admin" ? [...PERMISSIONS] : grants.filter((g) => g.role_id === r.id).map((g) => g.slug),
  }));
}

export async function listPermissions() {
  return query<{ slug: Permission; name: string; description: string | null; group_name: string }>(
    "SELECT slug, name, description, group_name FROM permissions ORDER BY group_name, id"
  );
}

export async function createRole(input: { slug: string; name: string; description: string | null }, session: AdminSession) {
  try {
    const res = await run("INSERT INTO roles (slug, name, description, is_system) VALUES (?, ?, ?, 0)", [input.slug, input.name, input.description]);
    await logActivity(session.user.id, "role.create", `Created role “${input.name}”`, { entityType: "role", entityId: res.insertId });
    return res.insertId;
  } catch (err) {
    if (isDuplicateKeyError(err)) throw conflict("A role with that identifier already exists");
    throw err;
  }
}

export async function setRolePermissions(roleId: number, permissions: Permission[], session: AdminSession) {
  const role = await queryOne<{ slug: string; name: string }>("SELECT slug, name FROM roles WHERE id = ?", [roleId]);
  if (!role) throw notFound();
  if (role.slug === "super_admin") throw badRequest("The Super Admin role always has every permission");
  const before = (await listRoles()).find((r) => r.id === roleId)?.permissions ?? [];
  await withTransaction(async (conn) => {
    await run("DELETE FROM role_permissions WHERE role_id = ?", [roleId], conn);
    const unique = [...new Set(permissions)];
    if (unique.length) {
      await run(
        `INSERT INTO role_permissions (role_id, permission_id)
         SELECT ?, id FROM permissions WHERE slug IN (${placeholders(unique.length)})`,
        [roleId, ...unique],
        conn
      );
    }
    await logActivity(session.user.id, "role.permissions", `Changed permissions of role “${role.name}”`, {
      entityType: "role", entityId: roleId,
      metadata: { added: unique.filter((p) => !before.includes(p)), removed: before.filter((p) => !unique.includes(p)) },
      conn,
    });
  });
  // Permissions are loaded from the database on every request, so the change applies immediately.
}

export async function deleteRole(roleId: number, session: AdminSession) {
  const role = await queryOne<{ name: string; is_system: number; n: number }>(
    "SELECT name, is_system, (SELECT COUNT(*) FROM admin_user_roles WHERE role_id = ?) AS n FROM roles WHERE id = ?",
    [roleId, roleId]
  );
  if (!role) throw notFound();
  if (role.is_system) throw badRequest("Built-in roles cannot be deleted");
  if (Number(role.n) > 0) throw conflict("Remove this role from all users first");
  await run("DELETE FROM roles WHERE id = ?", [roleId]);
  await logActivity(session.user.id, "role.delete", `Deleted role “${role.name}”`, { entityType: "role", entityId: roleId });
}

/** Active administrators, for owner pickers. */
export async function listActiveAdmins(): Promise<{ id: number; name: string }[]> {
  return query<{ id: number; name: string }>("SELECT id, name FROM admin_users WHERE status = 'active' ORDER BY name");
}
