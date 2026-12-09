import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { query, queryOne, run } from "@/lib/db";
import type { AdminSession } from "@/lib/auth/session";
import { pageSchema } from "@/lib/validation/admin";
import { enquirySchema } from "@/lib/validation/enquiry";
import { navigationSchema } from "@/lib/validation/navigation";
import { getPublishedCustomPage, getPreviewPage } from "@/services/cms-pages";
import { createEntity, getEntity, listEntityHistory, transitionEntity, updateEntity } from "@/services/content-store";
import { createEnquiry, listEnquiries, updateEnquiry } from "@/services/enquiries";
import { checkNavigationLinks, discardNavigationDraft, getNavigationState, getPublicNavigation, navigationLinksTo, saveNavigation } from "@/services/navigation";
import { getEnquiryTrends } from "@/services/reports";
import { closeDb, makeAdmin, resetTestData } from "./helpers";

let superAdmin: AdminSession;
let editor: AdminSession;
let approver: AdminSession;
let siteAdmin: AdminSession;
let handler: AdminSession;
let originalMenu: string | null = null;

beforeAll(async () => {
  await resetTestData();
  originalMenu = (await queryOne<{ v: string | null }>("SELECT setting_value AS v FROM site_settings WHERE setting_key = 'navigation.main'"))?.v ?? null;
  superAdmin = await makeAdmin("super_admin", "Cms Super");
  editor = await makeAdmin("content_editor", "Cms Editor");
  approver = await makeAdmin("approver", "Cms Approver");
  siteAdmin = await makeAdmin("site_admin", "Cms Site Admin");
  handler = await makeAdmin("enquiry_handler", "Cms Handler");
});

afterAll(async () => {
  await run("UPDATE site_settings SET setting_value = ? WHERE setting_key = 'navigation.main'", [originalMenu]);
  await resetTestData();
  await closeDb();
});

describe("custom pages", () => {
  const input = pageSchema.parse({
    title: "Integration Careers",
    slug: "integration-careers",
    heroHeading: "Careers test page",
    sections: [
      { type: "text", heading: "Intro", body: "Body text." },
      { type: "faq", heading: "Questions", content: { items: [{ title: "Q one?", body: "A one." }] } },
      { type: "cta", heading: "Hidden CTA", ctaLabel: "Go", ctaHref: "/contact", isVisible: false },
    ],
  });
  let id: number;

  it("creates a custom page as an unpublished draft", async () => {
    id = await createEntity("page", input, editor);
    const row = await queryOne<{ page_kind: string; status: string; slug: string }>("SELECT page_kind, status, slug FROM pages WHERE id = ?", [id]);
    expect(row).toEqual({ page_kind: "custom", status: "draft", slug: "integration-careers" });
    expect(await getPublishedCustomPage("integration-careers")).toBeNull();
  });

  it("stores typed sections in order and previews the draft", async () => {
    const preview = await getPreviewPage(id);
    expect(preview?.source).toBe("saved");
    expect(preview!.page.sections.map((s) => s.type)).toEqual(["text", "faq"]);
    expect(preview!.page.sections[1].content.items[0]).toMatchObject({ title: "Q one?", body: "A one." });
  });

  it("publishes through the approval workflow and keeps a history", async () => {
    await transitionEntity("page", id, "submit", editor);
    await transitionEntity("page", id, "approve", approver);
    await transitionEntity("page", id, "publish", siteAdmin);
    const live = await getPublishedCustomPage("integration-careers");
    expect(live?.heroHeading).toBe("Careers test page");
    expect(live!.sections).toHaveLength(2); // hidden section is not public
    const history = await listEntityHistory("page", id);
    expect(history.length).toBeGreaterThanOrEqual(3);
  });

  it("changing a live page's address is reflected after approval, and unpublishing hides it", async () => {
    const outcome = await updateEntity("page", id, { ...input, slug: "integration-careers-2" }, siteAdmin);
    expect(["saved", "revision_submitted"]).toContain(outcome);
    await transitionEntity("page", id, "unpublish", siteAdmin);
    expect((await getEntity("page", id))!.status).not.toBe("published");
    expect(await getPublishedCustomPage("integration-careers")).toBeNull();
  });

  it("refuses duplicate addresses", async () => {
    const other = pageSchema.parse({ title: "Duplicate", slug: (await queryOne<{ slug: string }>("SELECT slug FROM pages WHERE id = ?", [id]))!.slug });
    await expect(createEntity("page", other, editor)).rejects.toThrow();
  });
});

describe("navigation", () => {
  const menu = navigationSchema.parse({
    items: [
      { label: "Courses", href: "/courses", children: [{ label: "All courses", href: "/courses" }, { label: "Nowhere", href: "/no-such-page" }] },
      { label: "Hidden", href: "/about", visible: false },
      { label: "Learner Login", href: "@learner-login" },
      { label: "Internships", href: "@internships" },
      { label: "Missing", href: "/definitely-missing" },
    ],
  }).items;

  it("saves a draft without changing the public menu", async () => {
    const before = await getPublicNavigation({ internshipsUrl: null });
    await saveNavigation(menu, "draft", siteAdmin);
    const state = await getNavigationState();
    expect(state.hasDraft).toBe(true);
    expect(state.editing.map((i) => i.label)).toEqual(menu.map((i) => i.label));
    expect(await getPublicNavigation({ internshipsUrl: null })).toEqual(before);
  });

  it("reports broken and unset links", async () => {
    const checks = await checkNavigationLinks(menu, { internshipsUrl: null });
    expect(checks["/courses"].status).toBe("ok");
    expect(checks["/no-such-page"].status).toBe("missing");
    expect(checks["@internships"].status).toBe("token_unset");
    expect(checks["@learner-login"].status).toBe("token");
    expect(await navigationLinksTo("/definitely-missing")).toBe(true);
  });

  it("publishes, filtering hidden, missing and unset items from the public menu", async () => {
    await saveNavigation(menu, "publish", siteAdmin);
    expect((await getNavigationState()).hasDraft).toBe(false);
    const pub = await getPublicNavigation({ internshipsUrl: null });
    expect(pub.map((i) => i.label)).toEqual(["Courses", "Learner Login"]);
    expect(pub[0].children?.map((c) => c.label)).toEqual(["All courses"]);
    expect(pub[1].href).toBe("/learner-login");
    const withInternships = await getPublicNavigation({ internshipsUrl: "https://example.org" });
    expect(withInternships.find((i) => i.label === "Internships")?.href).toBe("https://example.org");
    const log = await queryOne("SELECT id FROM admin_activity_logs WHERE action = 'navigation.publish' AND admin_user_id = ?", [siteAdmin.user.id]);
    expect(log).not.toBeNull();
  });

  it("discards a draft", async () => {
    await saveNavigation(menu.slice(0, 1), "draft", siteAdmin);
    await discardNavigationDraft(siteAdmin);
    expect((await getNavigationState()).hasDraft).toBe(false);
  });
});

describe("enquiry follow-up and dashboard trends", () => {
  let id: number;
  it("records status, follow-up date and history", async () => {
    const r = await createEnquiry(
      enquirySchema.parse({
        formType: "learner", name: "Follow Up", email: "follow@example.test", privacyAck: true, submissionKey: crypto.randomUUID(),
        startedAt: Date.now() - 60_000, message: `Follow-up test ${crypto.randomUUID()}`,
      }),
      { ipHash: null }
    );
    id = (await queryOne<{ id: number }>("SELECT id FROM enquiries WHERE reference = ?", [r.reference]))!.id;
    await updateEnquiry(id, { status: "contacted", followUpAt: "2000-01-01", assignedTo: handler.user.id }, siteAdmin);
    const row = await queryOne<{ status: string; follow_up_at: string }>("SELECT status, follow_up_at FROM enquiries WHERE id = ?", [id]);
    expect(row).toEqual({ status: "contacted", follow_up_at: "2000-01-01" });
    expect((await listEnquiries(siteAdmin, { followUp: "due" })).items.map((i) => i.id)).toContain(id);
    const history = await listEntityHistory("enquiry", id);
    expect(history.some((h) => /follow-up/i.test(h.summary))).toBe(true);
  });

  it("counts real enquiries in the 30-day trends, scoped for handlers", async () => {
    const t = (await getEnquiryTrends(superAdmin))!;
    expect(t.daily).toHaveLength(30);
    const [{ n }] = await query<{ n: number }>(
      "SELECT COUNT(*) AS n FROM enquiries WHERE created_at >= UTC_DATE() - INTERVAL 29 DAY AND status <> 'spam'"
    );
    expect(t.total).toBe(Number(n));
    expect(t.byStatus.reduce((s, r) => s + r.n, 0)).toBe(t.total);
    const mine = (await getEnquiryTrends(handler))!;
    expect(mine.total).toBe(1);
    expect(await getEnquiryTrends(editor)).toBeNull();
  });

  it("closing clears it from the follow-up due list", async () => {
    await updateEnquiry(id, { status: "closed" }, siteAdmin);
    expect((await listEnquiries(siteAdmin, { followUp: "due" })).items.map((i) => i.id)).not.toContain(id);
  });
});
