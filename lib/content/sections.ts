import "@/lib/validation/zod-setup";
import { z } from "zod";

/**
 * Typed CMS page sections. Shared by the admin editor (client), the API
 * validation and the public renderer, so it must stay free of server imports.
 *
 * A section is a row in `page_sections`: common columns (heading, body, button,
 * image, visibility, background) plus a type-specific JSON `content` object.
 */

export const SECTION_TYPES = {
  text: { label: "Text and image", hint: "Heading, formatted text, optional button and image." },
  hero: { label: "Hero banner", hint: "A large navy banner with a heading, short text and a button." },
  features: { label: "Feature cards", hint: "Cards with an icon, title, text and optional link." },
  services: { label: "Service list", hint: "Icon rows beside an introduction. Good for services or offerings." },
  stats: { label: "Statistics", hint: "Figures with labels. Use only verified figures." },
  steps: { label: "Process steps", hint: "Numbered steps in order." },
  faq: { label: "FAQ", hint: "Questions that expand to show answers." },
  checklist: { label: "Checklist", hint: "A short list of points with tick marks." },
  panels: { label: "Highlight panels", hint: "Two or three large panels, each with its own button." },
  cta: { label: "Call to action", hint: "A navy band with one or two buttons." },
  contact: { label: "Contact details and map", hint: "Approved contact details from Settings, and the map when enabled." },
  form: { label: "Enquiry form", hint: "One of the website enquiry forms. Submissions go to Admin → Enquiries." },
  courses: { label: "Programme list", hint: "Published programmes from Admin → Courses. Hidden when none match." },
  insights: { label: "Latest insights", hint: "Published articles from Admin → Insights. Hidden when none exist." },
} as const;
export type SectionType = keyof typeof SECTION_TYPES;
export const SECTION_TYPE_KEYS = Object.keys(SECTION_TYPES) as [SectionType, ...SectionType[]];

/** Which item fields each type uses (drives the editor). */
export const ITEM_FIELDS: Partial<Record<SectionType, { noun: string; fields: ("icon" | "title" | "body" | "href" | "cta" | "value")[]; max: number }>> = {
  features: { noun: "card", fields: ["icon", "title", "body", "href", "cta"], max: 12 },
  services: { noun: "service", fields: ["icon", "title", "body", "href"], max: 12 },
  stats: { noun: "figure", fields: ["value", "title"], max: 6 },
  steps: { noun: "step", fields: ["icon", "title", "body"], max: 8 },
  faq: { noun: "question", fields: ["title", "body"], max: 20 },
  checklist: { noun: "point", fields: ["title", "body"], max: 16 },
  panels: { noun: "panel", fields: ["icon", "value", "title", "body", "href", "cta"], max: 3 },
};

export const SECTION_BACKGROUNDS = { auto: "Automatic (alternating)", white: "White", soft: "Light blue", navy: "Navy", gold: "Warm gold" } as const;
export type SectionBackground = keyof typeof SECTION_BACKGROUNDS;

export const SECTION_FORMS = {
  general: "General enquiry",
  learner: "Course enquiry",
  corporate: "Team training enquiry",
  college: "College partnership enquiry",
  projects: "Projects and workshops enquiry",
} as const;
export type SectionForm = keyof typeof SECTION_FORMS;

export const COURSE_SOURCES = {
  featured: "Featured programmes",
  latest: "All current programmes",
  workshops_projects: "Workshops and guided projects",
  corporate: "Programmes for teams",
} as const;

export const FEATURE_LAYOUTS = { grid: "Card grid", tiles: "Topic tiles", split: "Text beside cards", overlap: "Overlapping the hero (first section only)" } as const;

/** Icons editors can choose. Names map to lucide icons in components/sections/icons.ts. */
export const SECTION_ICONS = [
  "sparkles", "user", "users", "graduation-cap", "building", "briefcase", "compass", "message-square", "messages",
  "user-check", "log-in", "list-checks", "calendar", "badge-check", "clipboard", "wrench", "hammer", "folder-git",
  "presentation", "lightbulb", "target", "route", "file-text", "shield-check", "refresh", "book-open", "code", "cloud",
  "brain", "server", "database", "lock", "handshake", "rocket", "layers", "mail", "phone", "map-pin", "school", "laptop",
] as const;
export type SectionIcon = (typeof SECTION_ICONS)[number];

/** Special link values resolved from Settings when the page renders. */
export const LINK_TOKENS = {
  "@learner-login": "Learner Login (checks the platform first)",
  "@internships": "Internships website (from Settings)",
  "@lms-help": "Learner login help (from Settings)",
  "@accessibility-email": "Accessibility feedback email (from Settings)",
} as const;

const opt = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .nullish()
    .transform((v) => (v ? v : null));

/** Site path, #anchor, link token, or full http(s)/mailto URL. */
export const sectionHref = z
  .string()
  .trim()
  .max(500)
  .refine((v) => {
    if (v in LINK_TOKENS) return true;
    if (/^#[a-z0-9-]{1,60}$/.test(v)) return true;
    if (v.startsWith("/")) return !v.startsWith("//") && !v.includes("\\");
    try {
      const u = new URL(v);
      return u.protocol === "https:" || u.protocol === "http:" || u.protocol === "mailto:";
    } catch {
      return false;
    }
  }, "Use a site path (/courses), an anchor (#enquiry) or a full https:// link")
  .nullish()
  .or(z.literal(""))
  .transform((v) => (v ? v : null));

export const sectionItemSchema = z.object({
  icon: z.enum(SECTION_ICONS).nullish().or(z.literal("")).transform((v) => (v ? v : null)),
  title: opt(200),
  body: opt(2000),
  href: sectionHref,
  cta: opt(80),
  value: opt(40),
});
export type SectionItem = z.infer<typeof sectionItemSchema>;

export const sectionContentSchema = z
  .object({
    items: z.array(sectionItemSchema).max(24).default([]),
    layout: z.enum(Object.keys(FEATURE_LAYOUTS) as [keyof typeof FEATURE_LAYOUTS]).nullish().transform((v) => v ?? null),
    columns: z.number().int().min(2).max(5).nullish().transform((v) => v ?? null),
    imagePosition: z.enum(["left", "right"]).nullish().transform((v) => v ?? null),
    form: z.enum(Object.keys(SECTION_FORMS) as [SectionForm]).nullish().transform((v) => v ?? null),
    source: z.enum(Object.keys(COURSE_SOURCES) as [keyof typeof COURSE_SOURCES]).nullish().transform((v) => v ?? null),
    limit: z.number().int().min(1).max(12).nullish().transform((v) => v ?? null),
    secondaryLabel: opt(80),
    secondaryHref: sectionHref,
    note: opt(500),
  })
  .prefault({});
export type SectionContent = z.infer<typeof sectionContentSchema>;

export const pageSectionSchema = z
  .object({
    type: z.enum(SECTION_TYPE_KEYS).default("text"),
    sectionKey: z
      .string()
      .trim()
      .max(60)
      .regex(/^[a-z0-9-]*$/, "Anchor: lowercase letters, numbers, hyphens")
      .nullish()
      .transform((v) => (v ? v : null)),
    eyebrow: opt(120),
    heading: opt(200),
    body: opt(20000),
    ctaLabel: opt(80),
    ctaHref: sectionHref,
    mediaId: z
      .union([z.number(), z.string()])
      .nullish()
      .transform((v, ctx) => {
        if (v === null || v === undefined || v === "") return null;
        const n = Number(v);
        if (!Number.isInteger(n) || n < 1) {
          ctx.addIssue({ code: "custom", message: "Choose an image from the list" });
          return z.NEVER;
        }
        return n;
      }),
    isVisible: z.boolean().default(true),
    background: z.enum(Object.keys(SECTION_BACKGROUNDS) as [SectionBackground]).default("auto"),
    content: sectionContentSchema,
  })
  .superRefine((s, ctx) => {
    const items = s.content.items;
    const need = (cond: boolean, path: (string | number)[], message: string) => {
      if (!cond) ctx.addIssue({ code: "custom", path, message });
    };
    if (ITEM_FIELDS[s.type]) {
      need(items.length > 0, ["content", "items"], `Add at least one ${ITEM_FIELDS[s.type]!.noun}`);
      need(items.length <= ITEM_FIELDS[s.type]!.max, ["content", "items"], `Use at most ${ITEM_FIELDS[s.type]!.max} items`);
    }
    items.forEach((it, i) => {
      if (s.type === "stats") need(!!it.value && !!it.title, ["content", "items", i, "value"], "Each figure needs a value and a label");
      else if (ITEM_FIELDS[s.type]) need(!!it.title, ["content", "items", i, "title"], s.type === "faq" ? "Write the question" : "Add a title");
      if (s.type === "faq") need(!!it.body, ["content", "items", i, "body"], "Write the answer");
    });
    if (s.type === "form") need(!!s.content.form, ["content", "form"], "Choose which form to show");
    if (s.type === "cta") need(!!s.heading && !!s.ctaLabel && !!s.ctaHref, ["heading"], "A call to action needs a heading, button text and button link");
    if (s.type === "hero") need(!!s.heading, ["heading"], "A hero banner needs a heading");
    if ((s.ctaLabel && !s.ctaHref) || (!s.ctaLabel && s.ctaHref)) need(false, ["ctaHref"], "Give both the button text and its link, or neither");
  });
export type PageSectionInput = z.infer<typeof pageSectionSchema>;

/** A section as stored in code defaults (no database ids; images not used). */
export interface SectionDefault {
  type: SectionType;
  sectionKey?: string | null;
  eyebrow?: string | null;
  heading?: string | null;
  body?: string | null;
  ctaLabel?: string | null;
  ctaHref?: string | null;
  background?: SectionBackground;
  content?: Partial<Omit<SectionContent, "items">> & { items?: Partial<SectionItem>[] };
}

/** Normalise a default into the full input shape used by the editor and renderer. */
export function normaliseSection(d: SectionDefault): PageSectionInput {
  return {
    type: d.type,
    sectionKey: d.sectionKey ?? null,
    eyebrow: d.eyebrow ?? null,
    heading: d.heading ?? null,
    body: d.body ?? null,
    ctaLabel: d.ctaLabel ?? null,
    ctaHref: d.ctaHref ?? null,
    mediaId: null,
    isVisible: true,
    background: d.background ?? "auto",
    content: {
      items: (d.content?.items ?? []).map((it) => ({
        icon: (it.icon as SectionIcon) ?? null, title: it.title ?? null, body: it.body ?? null, href: it.href ?? null, cta: it.cta ?? null, value: it.value ?? null,
      })),
      layout: d.content?.layout ?? null,
      columns: d.content?.columns ?? null,
      imagePosition: d.content?.imagePosition ?? null,
      form: d.content?.form ?? null,
      source: d.content?.source ?? null,
      limit: d.content?.limit ?? null,
      secondaryLabel: d.content?.secondaryLabel ?? null,
      secondaryHref: d.content?.secondaryHref ?? null,
      note: d.content?.note ?? null,
    },
  };
}
