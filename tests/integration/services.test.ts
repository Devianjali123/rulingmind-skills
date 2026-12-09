import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { query, queryOne } from "@/lib/db";
import type { AdminSession } from "@/lib/auth/session";
import { courseSchema } from "@/lib/validation/admin";
import { enquirySchema } from "@/lib/validation/enquiry";
import { createAdminUser, updateAdminUser } from "@/services/admin-users";
import { getCourseBySlug, searchCourses } from "@/services/catalogue";
import { createEntity, decideRevision, getEntity, transitionEntity, updateEntity } from "@/services/content-store";
import { createEnquiry, exportEnquiries, listEnquiries, updateEnquiry } from "@/services/enquiries";
import { createDataRequest, erasePersonalData, getDataRequest } from "@/services/privacy";
import { runRetention } from "@/services/retention";
import { closeDb, makeAdmin, resetTestData } from "./helpers";

let superAdmin: AdminSession;
let editor: AdminSession;
let approver: AdminSession;
let siteAdmin: AdminSession;
let handler: AdminSession;
let otherHandler: AdminSession;

const key = () => crypto.randomUUID();
const learner = (over: Record<string, unknown> = {}) =>
  enquirySchema.parse({
    formType: "learner", name: "Test Learner", email: "learner@example.test", privacyAck: true, marketingConsent: true,
    submissionKey: key(), startedAt: Date.now() - 60_000, message: `Interested ${crypto.randomUUID()}`, ...over,
  });

beforeAll(async () => {
  await resetTestData();
  superAdmin = await makeAdmin("super_admin", "Test Super");
  editor = await makeAdmin("content_editor", "Test Editor");
  approver = await makeAdmin("approver", "Test Approver");
  siteAdmin = await makeAdmin("site_admin", "Test Site Admin");
  handler = await makeAdmin("enquiry_handler", "Test Handler");
  otherHandler = await makeAdmin("enquiry_handler", "Test Handler Two");
});

afterAll(async () => {
  await resetTestData();
  await closeDb();
});

describe("enquiries", () => {
  it("stores an enquiry with purpose-specific consent records", async () => {
    const r = await createEnquiry(learner(), { ipHash: "a".repeat(64) });
    expect(r.duplicate).toBe(false);
    expect(r.reference).toMatch(/^ENQ-/);
    const e = await queryOne<{ id: number; status: string; spam_suspected: number }>("SELECT id, status, spam_suspected FROM enquiries WHERE reference = ?", [r.reference]);
    expect(e).toMatchObject({ status: "new", spam_suspected: 0 });
    const consents = await query<{ purpose: string }>("SELECT purpose FROM consent_records WHERE enquiry_id = ? ORDER BY purpose", [e!.id]);
    expect(consents.map((c) => c.purpose)).toEqual(["enquiry_response", "marketing"]);
  });

  it("is idempotent for the same submission key and blocks identical repeats", async () => {
    const input = learner();
    const first = await createEnquiry(input, { ipHash: null });
    const again = await createEnquiry(input, { ipHash: null });
    expect(again).toEqual({ reference: first.reference, duplicate: true });
    const repeat = await createEnquiry({ ...input, submissionKey: key() }, { ipHash: null });
    expect(repeat).toEqual({ reference: first.reference, duplicate: true });
  });

  it("marks honeypot submissions as spam and flags very fast ones", async () => {
    const spam = await createEnquiry(learner({ website: "http://spam.example" }), { ipHash: null });
    const fast = await createEnquiry(learner({ startedAt: Date.now() - 200 }), { ipHash: null });
    const rows = await query<{ reference: string; status: string; spam_suspected: number }>("SELECT reference, status, spam_suspected FROM enquiries WHERE reference IN (?, ?)", [spam.reference, fast.reference]);
    expect(rows.find((r) => r.reference === spam.reference)).toMatchObject({ status: "spam", spam_suspected: 1 });
    expect(rows.find((r) => r.reference === fast.reference)).toMatchObject({ status: "new", spam_suspected: 1 });
  });

  it("limits enquiry handlers to enquiries assigned to them", async () => {
    const r = await createEnquiry(learner({ name: "Assigned Person" }), { ipHash: null });
    const { id } = (await queryOne<{ id: number }>("SELECT id FROM enquiries WHERE reference = ?", [r.reference]))!;
    expect((await listEnquiries(handler, {})).total).toBe(0);
    await expect(updateEnquiry(id, { assignedTo: handler.user.id }, handler)).rejects.toThrow();
    await updateEnquiry(id, { assignedTo: handler.user.id }, siteAdmin);
    expect((await listEnquiries(handler, {})).items.map((i) => i.reference)).toEqual([r.reference]);
    expect((await listEnquiries(otherHandler, {})).total).toBe(0);
    await updateEnquiry(id, { status: "responded" }, handler);
    expect((await queryOne<{ status: string }>("SELECT status FROM enquiries WHERE id = ?", [id]))!.status).toBe("responded");
  });

  it("exports enquiries and logs the export", async () => {
    const rows = await exportEnquiries(siteAdmin, {});
    expect(rows.length).toBeGreaterThan(0);
    const log = await queryOne("SELECT id FROM admin_activity_logs WHERE action = 'enquiry.export' AND admin_user_id = ?", [siteAdmin.user.id]);
    expect(log).not.toBeNull();
  });
});

describe("content approval workflow", () => {
  const base = courseSchema.parse({
    title: "Integration Test Programme", slug: "integration-test-programme", programmeType: "course", summary: "Test summary.",
    level: "beginner", deliveryFormat: "online_live", feeMode: "request", availability: "open", ctaType: "enquire",
    learningOutcomes: ["Outcome one"], modules: [{ title: "Module A" }],
  });
  let id: number;

  it("creates a draft that is not public", async () => {
    id = await createEntity("course", base, editor);
    expect((await getEntity("course", id))!.status).toBe("draft");
    expect(await getCourseBySlug(base.slug)).toBeNull();
  });

  it("rejects duplicate slugs", async () => {
    await expect(createEntity("course", base, editor)).rejects.toThrow(/slug/i);
  });

  it("editor cannot approve or publish; approver approves; site admin publishes", async () => {
    await transitionEntity("course", id, "submit", editor);
    await expect(updateEntity("course", id, base, editor)).rejects.toThrow(/awaiting review/i);
    await expect(transitionEntity("course", id, "approve", editor)).rejects.toThrow();
    await transitionEntity("course", id, "approve", approver);
    await expect(transitionEntity("course", id, "publish", editor)).rejects.toThrow();
    await transitionEntity("course", id, "publish", siteAdmin);
    const live = await getCourseBySlug(base.slug);
    expect(live?.title).toBe(base.title);
    expect((await searchCourses({ q: "Integration Test" })).total).toBe(1);
  });

  it("an editor's change to a live fee becomes a pending revision until approved", async () => {
    const proposed = { ...base, feeMode: "fixed" as const, feeAmount: 12000 };
    expect(await updateEntity("course", id, proposed, editor)).toBe("revision_submitted");
    const rec = (await getEntity("course", id))!;
    expect(rec.data.feeMode).toBe("request");
    expect(rec.pendingRevision!.sensitiveFields).toEqual(expect.arrayContaining(["feeMode", "feeAmount"]));
    expect((await getCourseBySlug(base.slug))!.fee).toBeNull();

    await expect(decideRevision(rec.pendingRevision!.id, "reject", approver)).rejects.toThrow(/comment/i);
    await decideRevision(rec.pendingRevision!.id, "approve", approver);
    const after = (await getEntity("course", id))!;
    expect(after.data.feeAmount).toBe(12000);
    expect(after.pendingRevision).toBeNull();
    expect((await getCourseBySlug(base.slug))!.fee).toEqual({ amount: 12000, currency: "INR" });
  });

  it("archiving removes it from the public catalogue", async () => {
    await transitionEntity("course", id, "archive", siteAdmin);
    expect(await getCourseBySlug(base.slug)).toBeNull();
  });
});

describe("privacy requests", () => {
  it("withdraws marketing consent immediately on request", async () => {
    const r = await createDataRequest({ requestType: "withdraw_consent", name: "Test Learner", email: "learner@example.test", details: undefined, submissionKey: key() }, { ipHash: null });
    const d = await queryOne<{ status: string }>("SELECT status FROM data_requests WHERE reference = ?", [r.reference]);
    expect(d!.status).toBe("completed");
    const active = await query("SELECT id FROM consent_records WHERE email = ? AND purpose = 'marketing' AND withdrawn_at IS NULL", ["learner@example.test"]);
    expect(active).toHaveLength(0);
  });

  it("erasure anonymises enquiries but keeps hashed consent evidence", async () => {
    const r = await createDataRequest({ requestType: "erasure", name: "Test Learner", email: "learner@example.test", details: undefined, submissionKey: key() }, { ipHash: null });
    const { id } = (await queryOne<{ id: number }>("SELECT id FROM data_requests WHERE reference = ?", [r.reference]))!;
    const result = await erasePersonalData(id, superAdmin);
    expect(result.enquiries).toBeGreaterThan(0);
    expect(await query("SELECT id FROM enquiries WHERE email = ?", ["learner@example.test"])).toHaveLength(0);
    const evidence = await query("SELECT id FROM consent_records WHERE email IS NULL AND withdrawn_at IS NOT NULL");
    expect(evidence.length).toBeGreaterThan(0);
    expect((await getDataRequest(id))!.summary!.enquiries).toBe(0);
  });
});

describe("administrator safeguards", () => {
  it("only a super admin can grant the super admin role", async () => {
    const roles = await query<{ id: number; slug: string }>("SELECT id, slug FROM roles");
    const superRole = roles.find((r) => r.slug === "super_admin")!.id;
    await expect(createAdminUser({ email: "x@example.test", name: "X", roleIds: [superRole] }, siteAdmin)).rejects.toThrow(/Super Admin/);
    const created = await createAdminUser({ email: "invitee@example.test", name: "Invitee", roleIds: [roles.find((r) => r.slug === "content_editor")!.id] }, superAdmin);
    expect(created.inviteLink).toMatch(/\/admin\/reset-password\?token=/);
    const stored = await queryOne<{ token_hash: string }>("SELECT token_hash FROM password_reset_tokens WHERE admin_user_id = ?", [created.id]);
    expect(created.inviteLink).not.toContain(stored!.token_hash);
  });

  it("the last active super admin cannot be deactivated or demoted", async () => {
    await expect(updateAdminUser(superAdmin.user.id, { status: "deactivated" }, superAdmin)).rejects.toThrow();
    const other = await makeAdmin("site_admin", "Promotable");
    void other;
    const roles = await query<{ id: number; slug: string }>("SELECT id, slug FROM roles");
    await expect(updateAdminUser(superAdmin.user.id, { roleIds: [roles.find((r) => r.slug === "site_admin")!.id] }, superAdmin)).rejects.toThrow();
  });
});

describe("retention", () => {
  it("runs and reports counts", async () => {
    const r = await runRetention(superAdmin.user.id);
    expect(r).toHaveProperty("spamDeleted");
    expect(r.activityLogsDeleted).toBeGreaterThanOrEqual(0);
  });
});
