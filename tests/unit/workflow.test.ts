import { describe, expect, it } from "vitest";
import type { Permission } from "@/lib/auth/permissions";
import { DEFAULT_ROLE_PERMISSIONS } from "@/lib/auth/permissions";
import { availableActions, canTransition, changedFields, editMode, isLive } from "@/lib/content/workflow";

const set = (p: readonly Permission[]) => new Set<Permission>(p);
const editor = set(DEFAULT_ROLE_PERMISSIONS.content_editor);
const approver = set(DEFAULT_ROLE_PERMISSIONS.approver);
const siteAdmin = set(DEFAULT_ROLE_PERMISSIONS.site_admin);

describe("content workflow", () => {
  it("editor can submit a draft but not approve or publish", () => {
    expect(availableActions("draft", editor)).toEqual(["submit"]);
    expect(canTransition("approve", "in_review", editor)).toBe(false);
    expect(canTransition("publish", "approved", editor)).toBe(false);
  });

  it("approver approves or returns items in review", () => {
    expect(availableActions("in_review", approver).sort()).toEqual(["approve", "return"]);
  });

  it("nothing is published without passing approval", () => {
    for (const perms of [editor, approver, siteAdmin]) {
      expect(canTransition("publish", "draft", perms)).toBe(false);
      expect(canTransition("publish", "in_review", perms)).toBe(false);
    }
    expect(canTransition("publish", "approved", siteAdmin)).toBe(true);
  });

  it("edit modes follow the approval rules", () => {
    expect(editMode("draft", editor)).toBe("direct");
    expect(editMode("approved", editor)).toBe("direct_reset_to_draft");
    expect(editMode("published", editor)).toBe("revision");
    expect(editMode("published", approver)).toBe("direct");
    expect(editMode("in_review", editor)).toBe("locked");
    expect(editMode("archived", siteAdmin)).toBe("locked");
    expect(editMode("draft", set(["dashboard.view"]))).toBe("locked");
  });

  it("detects changed fields deeply", () => {
    expect(changedFields({ a: 1, b: ["x"], c: null }, { a: 1, b: ["x", "y"], c: undefined })).toEqual(["b"]);
  });

  it("scheduled content is live only after its publish time", () => {
    const now = new Date("2026-12-07T10:00:00Z");
    expect(isLive("scheduled", "2026-12-07T09:00:00Z", now)).toBe(true);
    expect(isLive("scheduled", "2026-12-08T09:00:00Z", now)).toBe(false);
    expect(isLive("approved", null, now)).toBe(false);
    expect(isLive("published", null, now)).toBe(true);
  });
});
