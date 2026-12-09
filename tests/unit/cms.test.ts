import { describe, expect, it } from "vitest";
import { SYSTEM_PAGES } from "@/lib/content/page-defaults";
import { LEARNER_LOGIN_PATH, mapDirectionsUrl, mapEmbedUrl, resolveHref } from "@/lib/content/links";
import { normaliseSection, pageSectionSchema, sectionHref } from "@/lib/content/sections";
import { pageSchema, RESERVED_PAGE_SLUGS } from "@/lib/validation/admin";
import { isNavProblem, navigationSaveSchema, navigationSchema, navHref } from "@/lib/validation/navigation";

const issues = (r: { success: boolean; error?: { issues: { message: string }[] } }) => (r.success ? [] : r.error!.issues.map((i) => i.message));

describe("page sections", () => {
  it("every built-in default section is valid input for the editor", () => {
    for (const [slug, page] of Object.entries(SYSTEM_PAGES)) {
      for (const [i, s] of page.sections.entries()) {
        const r = pageSectionSchema.safeParse(normaliseSection(s));
        expect(r.success, `${slug} section ${i}: ${issues(r).join("; ")}`).toBe(true);
      }
    }
  });

  it("defaults the type, background and content when omitted", () => {
    const r = pageSectionSchema.parse({ heading: "Hello" });
    expect(r).toMatchObject({ type: "text", background: "auto", isVisible: true, content: { items: [] } });
  });

  it("requires items, questions and answers for item-based sections", () => {
    expect(issues(pageSectionSchema.safeParse({ type: "faq" }))).toContain("Add at least one question");
    const faq = pageSectionSchema.safeParse({ type: "faq", content: { items: [{ title: "Q?" }] } });
    expect(issues(faq)).toContain("Write the answer");
    const stats = pageSectionSchema.safeParse({ type: "stats", content: { items: [{ title: "Learners" }] } });
    expect(issues(stats)).toContain("Each figure needs a value and a label");
  });

  it("requires a form choice, CTA fields and paired button text/link", () => {
    expect(issues(pageSectionSchema.safeParse({ type: "form" }))).toContain("Choose which form to show");
    expect(issues(pageSectionSchema.safeParse({ type: "cta", heading: "Talk to us" }))).toContain(
      "A call to action needs a heading, button text and button link"
    );
    expect(issues(pageSectionSchema.safeParse({ type: "text", ctaLabel: "Go" }))).toContain("Give both the button text and its link, or neither");
  });

  it("accepts site paths, anchors, tokens and http(s)/mailto links only", () => {
    for (const ok of ["/courses", "#enquiry", "@learner-login", "@internships", "https://example.com/x", "mailto:a@example.com"])
      expect(sectionHref.safeParse(ok).success, ok).toBe(true);
    for (const bad of ["javascript:alert(1)", "//evil.example", "/a\\b", "data:text/html,x", "ftp://x"])
      expect(sectionHref.safeParse(bad).success, bad).toBe(false);
    expect(sectionHref.parse("")).toBeNull();
  });
});

describe("custom page slugs", () => {
  it("rejects addresses used by built-in routes", () => {
    for (const slug of ["courses", "admin", "api", "learner-login", "preview", "contact"]) {
      expect(RESERVED_PAGE_SLUGS).toContain(slug);
      expect(pageSchema.safeParse({ title: "X", slug }).success, slug).toBe(false);
    }
  });
  it("accepts a new address", () => {
    expect(pageSchema.safeParse({ title: "Careers", slug: "careers" }).success).toBe(true);
  });
});

describe("navigation", () => {
  const item = (over: Record<string, unknown> = {}) => ({ label: "Courses", href: "/courses", ...over });

  it("parses older {label, href} menus with defaults", () => {
    const r = navigationSchema.parse({ items: [item()] });
    expect(r.items[0]).toEqual({ label: "Courses", href: "/courses", visible: true, children: [] });
    expect(navigationSaveSchema.parse({ items: [item()] }).action).toBe("draft");
  });

  it("accepts submenus and rejects too many items", () => {
    expect(navigationSchema.safeParse({ items: [item({ children: [item({ label: "Data", href: "/courses?category=data" })] })] }).success).toBe(true);
    expect(navigationSchema.safeParse({ items: Array.from({ length: 13 }, () => item()) }).success).toBe(false);
    expect(navigationSchema.safeParse({ items: [] }).success).toBe(false);
    expect(navigationSchema.safeParse({ items: [item({ children: Array.from({ length: 11 }, () => item()) })] }).success).toBe(false);
  });

  it("rejects unsafe links and empty labels", () => {
    for (const bad of ["javascript:alert(1)", "//evil.example", "mailto:x@example.com", ""]) expect(navHref.safeParse(bad).success, bad).toBe(false);
    expect(navigationSchema.safeParse({ items: [item({ label: " " })] }).success).toBe(false);
    expect(navigationSchema.safeParse({ items: [item({ label: "x".repeat(41) })] }).success).toBe(false);
  });

  it("flags only real link problems", () => {
    expect(["unpublished", "missing", "token_unset"].every((s) => isNavProblem(s as never))).toBe(true);
    expect(["ok", "external", "token"].some((s) => isNavProblem(s as never))).toBe(false);
  });
});

describe("link helpers", () => {
  it("resolves link tokens", () => {
    expect(resolveHref("@learner-login", { internshipsUrl: null })).toBe(LEARNER_LOGIN_PATH);
    expect(resolveHref("@internships", { internshipsUrl: null })).toBeNull();
    expect(resolveHref("@internships", { internshipsUrl: "https://example.org" })).toBe("https://example.org");
    expect(resolveHref("/about", { internshipsUrl: null })).toBe("/about");
    expect(resolveHref("", { internshipsUrl: null })).toBeNull();
  });
  it("encodes map queries", () => {
    expect(mapEmbedUrl("A & B, City")).toBe("https://www.google.com/maps?q=A%20%26%20B%2C%20City&output=embed");
    expect(mapDirectionsUrl("A & B")).toContain("destination=A%20%26%20B");
  });
});
