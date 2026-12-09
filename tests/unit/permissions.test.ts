import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_ROLE_PERMISSIONS, PERMISSIONS, ROLE_SLUGS, effectivePermissions, hasPermission } from "@/lib/auth/permissions";

const seed = fs.readFileSync(path.join(process.cwd(), "database/seeds/001_roles_permissions.sql"), "utf8");

describe("permissions", () => {
  it("seed SQL defines exactly the permissions known to the code", () => {
    const block = seed.slice(seed.indexOf("INSERT INTO permissions"), seed.indexOf("ON DUPLICATE KEY", seed.indexOf("INSERT INTO permissions")));
    const slugs = [...block.matchAll(/\('([a-z_]+\.[a-z_]+)'/g)].map((m) => m[1]);
    expect(new Set(slugs)).toEqual(new Set(PERMISSIONS));
  });

  it("seed SQL default grants match DEFAULT_ROLE_PERMISSIONS", () => {
    for (const role of ROLE_SLUGS.filter((r) => r !== "super_admin")) {
      const re = new RegExp(`p\\.slug IN \\(([^)]*)\\)\\s*WHERE r\\.slug = '${role}'`);
      const m = re.exec(seed);
      expect(m, `grants for ${role}`).not.toBeNull();
      const granted = [...m![1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
      expect(new Set(granted)).toEqual(new Set(DEFAULT_ROLE_PERMISSIONS[role]));
    }
  });

  it("super admin always has every permission", () => {
    const perms = effectivePermissions(["super_admin"], []);
    expect(perms.size).toBe(PERMISSIONS.length);
  });

  it("ignores unknown permission strings from the database", () => {
    const perms = effectivePermissions(["content_editor"], ["content.view", "totally.fake"]);
    expect([...perms]).toEqual(["content.view"]);
  });

  it("hasPermission matches any of a list", () => {
    const perms = new Set(["enquiries.view_assigned"] as const);
    expect(hasPermission(perms, ["enquiries.view_all", "enquiries.view_assigned"])).toBe(true);
    expect(hasPermission(perms, "enquiries.export")).toBe(false);
  });

  it("enquiry handlers cannot export, approve or manage users", () => {
    const h = DEFAULT_ROLE_PERMISSIONS.enquiry_handler;
    for (const p of ["enquiries.export", "content.approve", "users.manage", "enquiries.view_all"] as const) expect(h).not.toContain(p);
  });

  it("content editors cannot approve or publish their own work", () => {
    const e = DEFAULT_ROLE_PERMISSIONS.content_editor;
    expect(e).not.toContain("content.approve");
    expect(e).not.toContain("content.publish");
  });
});
