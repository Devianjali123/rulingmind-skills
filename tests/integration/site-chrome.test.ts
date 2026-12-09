import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { queryOne, run } from "@/lib/db";
import type { AdminSession } from "@/lib/auth/session";
import { articleSchema, courseSchema, pageSchema } from "@/lib/validation/admin";
import { footerSchema } from "@/lib/validation/navigation";
import { searchCourses } from "@/services/catalogue";
import { getPreviewPage, getPublishedCustomPage } from "@/services/cms-pages";
import { getArticlePreview, getCoursePreview } from "@/services/content-preview";
import { createEntity, decideRevision, getEntity, transitionEntity, updateEntity } from "@/services/content-store";
import { DEFAULT_FOOTER, discardFooterDraft, getFooterState, getPublicFooter, saveFooterMenu } from "@/services/navigation";
import { pageView } from "@/services/page-view";
import { hasSiteChromeSchema } from "@/services/schema-features";
import { closeDb, makeAdmin, resetTestData } from "./helpers";

/**
 * Migration 007 features against the TEST database: page hero eyebrow and
 * second button through the approval workflow, footer menu draft/publish,
 * course display order, and admin previews of courses and articles.
 */
let editor: AdminSession;
let approver: AdminSession;
let siteAdmin: AdminSession;
let originalFooter: string | null = null;

const publish = async (type: "page" | "course" | "article", id: number) => {
  await transitionEntity(type, id, "submit", editor);
  await transitionEntity(type, id, "approve", approver);
  await transitionEntity(type, id, "publish", siteAdmin);
};

beforeAll(async () => {
  await resetTestData();
  originalFooter = (await queryOne<{ v: string | null }>("SELECT setting_value AS v FROM site_settings WHERE setting_key = 'navigation.footer'"))?.v ?? null;
  editor = await makeAdmin("content_editor", "Chrome Editor");
  approver = await makeAdmin("approver", "Chrome Approver");
  siteAdmin = await makeAdmin("site_admin", "Chrome Site Admin");
});

afterAll(async () => {
  await run("UPDATE site_settings SET setting_value = ? WHERE setting_key = 'navigation.footer'", [originalFooter]);
  await run("UPDATE site_settings SET setting_value = NULL WHERE setting_key = 'navigation.footer_draft'");
  await resetTestData();
  await closeDb();
});

it("the test database has migration 007", async () => {
  expect(await hasSiteChromeSchema()).toBe(true);
});

describe("page hero eyebrow and second button", () => {
  const input = pageSchema.parse({
    title: "Chrome Hero Page",
    slug: "chrome-hero-page",
    heroEyebrow: "Small heading",
    heroHeading: "Hero title",
    heroCtaLabel: "First",
    heroCtaHref: "/courses",
    heroSecondaryLabel: "Second",
    heroSecondaryHref: "#enquiry",
    sections: [{ type: "text", heading: "Body", body: "Text." }],
  });
  let id: number;

  it("saves and reloads the new hero fields", async () => {
    id = await createEntity("page", input, editor);
    const data = (await getEntity("page", id))!.data;
    expect(data).toMatchObject({ heroEyebrow: "Small heading", heroSecondaryLabel: "Second", heroSecondaryHref: "#enquiry" });
  });

  it("shows them on the public page only after publishing", async () => {
    expect(await getPublishedCustomPage("chrome-hero-page")).toBeNull();
    await publish("page", id);
    const live = await getPublishedCustomPage("chrome-hero-page");
    expect(live).toMatchObject({ heroEyebrow: "Small heading", heroSecondaryLabel: "Second", heroSecondaryHref: "#enquiry" });
  });

  it("an editor's change to the live page waits for approval, is previewable, then goes live", async () => {
    const outcome = await updateEntity("page", id, { ...input, heroEyebrow: "Changed heading", heroSecondaryLabel: "Second v2" }, editor);
    expect(outcome).toBe("revision_submitted");
    expect((await getPublishedCustomPage("chrome-hero-page"))!.heroEyebrow).toBe("Small heading");
    const preview = await getPreviewPage(id);
    expect(preview?.source).toBe("pending_revision");
    expect(preview!.page).toMatchObject({ heroEyebrow: "Changed heading", heroSecondaryLabel: "Second v2" });
    const rev = (await getEntity("page", id))!.pendingRevision!;
    await decideRevision(rev.id, "approve", approver);
    expect((await getPublishedCustomPage("chrome-hero-page"))!).toMatchObject({ heroEyebrow: "Changed heading", heroSecondaryLabel: "Second v2" });
  });
});

describe("page view defaults", () => {
  it("keeps built-in hero values until the CMS sets them", () => {
    const def = pageView("home", null, { internshipsUrl: null });
    expect(def.eyebrow).toContain("RULINGMIND Skills");
    expect(def.cta).toEqual({ label: "Explore Courses", href: "/courses" });
    expect(def.secondaryCta).toEqual({ label: "Training for Teams", href: "/corporate-training" });
  });
});

describe("footer menu", () => {
  const footer = footerSchema.parse({
    items: [
      {
        label: "Learn",
        autoCategories: true,
        children: [
          { label: "All courses", href: "/courses" },
          { label: "Hidden link", href: "/about", visible: false },
          { label: "Broken link", href: "/no-such-page" },
          { label: "Help", href: "@lms-help" },
        ],
      },
      { label: "Hidden column", visible: false, children: [{ label: "Contact", href: "/contact" }] },
    ],
  }).items;

  it("a draft does not change the public footer", async () => {
    await run("UPDATE site_settings SET setting_value = NULL WHERE setting_key = 'navigation.footer'");
    await saveFooterMenu(footer, "draft", siteAdmin);
    const state = await getFooterState();
    expect(state.available).toBe(true);
    expect(state.hasDraft).toBe(true);
    expect((await getPublicFooter({ internshipsUrl: null })).map((c) => c.title)).toEqual(DEFAULT_FOOTER.map((c) => c.label));
  });

  it("publishing replaces it, leaving out hidden, broken and unset links", async () => {
    await saveFooterMenu(footer, "publish", siteAdmin);
    expect((await getFooterState()).hasDraft).toBe(false);
    const pub = await getPublicFooter({ internshipsUrl: null });
    expect(pub).toEqual([{ title: "Learn", autoCategories: true, links: [{ label: "All courses", href: "/courses" }] }]);
    const withHelp = await getPublicFooter({ internshipsUrl: null, lmsHelpUrl: "https://help.example.org" });
    expect(withHelp[0].links.map((l) => l.href)).toEqual(["/courses", "https://help.example.org"]);
    expect(await queryOne("SELECT id FROM admin_activity_logs WHERE action = 'footer.publish' AND admin_user_id = ?", [siteAdmin.user.id])).not.toBeNull();
  });

  it("discarding a draft keeps the published footer", async () => {
    await saveFooterMenu([{ ...footer[0], label: "Draft only" }], "draft", siteAdmin);
    await discardFooterDraft(siteAdmin);
    expect((await getFooterState()).hasDraft).toBe(false);
    expect((await getPublicFooter({ internshipsUrl: null }))[0].title).toBe("Learn");
  });
});

describe("course display order and previews", () => {
  const course = (title: string, slug: string, sortOrder: number) =>
    courseSchema.parse({
      title, slug, programmeType: "course", summary: "Summary.", level: "beginner", deliveryFormat: "online_live",
      feeMode: "request", availability: "open", ctaType: "enquire", learningOutcomes: ["Outcome"], modules: [{ title: "Module" }], sortOrder,
    });
  let a: number;
  let b: number;

  it("lists live courses by display order", async () => {
    a = await createEntity("course", course("Alpha order", "alpha-order", 20), editor);
    b = await createEntity("course", course("Beta order", "beta-order", 10), editor);
    expect((await getEntity("course", a))!.data.sortOrder).toBe(20);
    await publish("course", a);
    await publish("course", b);
    const { items } = await searchCourses({});
    expect(items.map((c) => c.slug)).toEqual(["beta-order", "alpha-order"]);
  });

  it("previews a live course's pending changes without changing the public page", async () => {
    await updateEntity("course", a, { ...course("Alpha renamed", "alpha-order", 20) }, editor);
    const p = await getCoursePreview(a);
    expect(p?.source).toBe("pending_revision");
    expect(p!.course.title).toBe("Alpha renamed");
    expect((await searchCourses({})).items.find((c) => c.slug === "alpha-order")!.title).toBe("Alpha order");
  });

  it("previews a draft article", async () => {
    const id = await createEntity(
      "article",
      articleSchema.parse({ title: "Draft insight", slug: "draft-insight", excerpt: "Excerpt.", body: "Body.", category: "cloud-euc", authorName: "Test Author", relatedCourseId: b }),
      editor
    );
    const p = await getArticlePreview(id);
    expect(p).toMatchObject({ source: "saved", status: "draft" });
    expect(p!.article).toMatchObject({ title: "Draft insight", author: "Test Author", relatedCourse: { slug: "beta-order", title: "Beta order" } });
  });
});
