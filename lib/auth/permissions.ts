/**
 * Permission catalogue and default role grants.
 * The database (seeds/001_roles_permissions.sql) is the runtime source of
 * truth; tests verify the two stay in sync. Client-safe (no server imports).
 */
export const PERMISSIONS = [
  "dashboard.view",
  "reports.view",
  "content.view",
  "content.edit",
  "content.approve",
  "content.publish",
  "categories.manage",
  "navigation.manage",
  "media.manage",
  "enquiries.view_all",
  "enquiries.view_assigned",
  "enquiries.update",
  "enquiries.assign",
  "enquiries.export",
  "privacy.manage",
  "settings.content",
  "settings.manage",
  "users.manage",
  "roles.manage",
  "audit.view",
  "maintenance.run",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_SLUGS = ["super_admin", "site_admin", "content_editor", "approver", "enquiry_handler"] as const;
export type RoleSlug = (typeof ROLE_SLUGS)[number];

export const DEFAULT_ROLE_PERMISSIONS: Record<RoleSlug, readonly Permission[]> = {
  super_admin: PERMISSIONS,
  site_admin: [
    "dashboard.view", "reports.view", "content.view", "content.edit", "content.publish",
    "categories.manage", "navigation.manage", "media.manage",
    "enquiries.view_all", "enquiries.update", "enquiries.assign", "enquiries.export",
    "privacy.manage", "settings.content",
  ],
  content_editor: ["dashboard.view", "content.view", "content.edit", "media.manage"],
  approver: ["dashboard.view", "reports.view", "content.view", "content.approve"],
  enquiry_handler: ["dashboard.view", "enquiries.view_assigned", "enquiries.update"],
};

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}

/** Super Admin always has every permission, regardless of stored grants. */
export function effectivePermissions(roles: string[], granted: string[]): Set<Permission> {
  if (roles.includes("super_admin")) return new Set(PERMISSIONS);
  return new Set(granted.filter(isPermission));
}

export function hasPermission(perms: Set<Permission> | Permission[], needed: Permission | Permission[]): boolean {
  const set = perms instanceof Set ? perms : new Set(perms);
  const list = Array.isArray(needed) ? needed : [needed];
  return list.some((p) => set.has(p));
}
