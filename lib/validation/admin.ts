import "@/lib/validation/zod-setup";
import { z } from "zod";
import {
  AVAILABILITY,
  CTA_TYPES,
  DATA_REQUEST_STATUSES,
  ENQUIRY_STATUSES,
  FEE_MODES,
  FORMATS,
  INSIGHT_CATEGORIES,
  LEVELS,
  PROGRAMME_TYPES,
  keysOf,
} from "@/lib/validation/options";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { pageSectionSchema as pageSectionSchemaLocal, sectionHref } from "@/lib/content/sections";

/** Admin-side input schemas (validated again on the server). */

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Slug is required")
  .max(160)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens");

/** Relative site path ("/courses") or an absolute http(s) URL. Blocks javascript:, data:, protocol-relative URLs. */
export const safeHref = z
  .string()
  .trim()
  .max(500)
  .refine((v) => {
    if (v.startsWith("/")) return !v.startsWith("//") && !v.includes("\\");
    try {
      const u = new URL(v);
      return u.protocol === "https:" || u.protocol === "http:" || u.protocol === "mailto:";
    } catch {
      return false;
    }
  }, "Use a site path starting with / or a full https:// link");

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .nullish()
    .transform((v) => (v ? v : null));

const reqText = (label: string, max: number) => z.string().trim().min(1, `${label} is required`).max(max, `${label} must be at most ${max} characters`);
const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .nullish()
  .or(z.literal(""))
  .transform((v) => (v ? v : null));
/** Empty form values become null BEFORE number coercion (z.coerce would turn "" into 0). */
const blankToNull = (v: unknown) => (v === "" || v === undefined ? null : v);
const optionalNumber = <S extends z.ZodType<number, unknown>>(schema: S) => z.preprocess(blankToNull, schema.nullable());
const idOrNull = optionalNumber(z.coerce.number().int().positive());
const optionalHref = safeHref.nullish().or(z.literal("")).transform((v) => (v ? v : null));

export const courseModuleSchema = z.object({
  title: reqText("Module title", 200),
  description: text(5000),
  durationText: text(80),
});

export const courseSchema = z
  .object({
    title: reqText("Title", 200),
    slug: slugSchema,
    categoryId: idOrNull,
    programmeType: z.enum(keysOf(PROGRAMME_TYPES)),
    summary: reqText("Short learning outcome / summary", 500),
    description: text(20000),
    audience: text(500),
    level: z.enum(keysOf(LEVELS)),
    deliveryFormat: z.enum(keysOf(FORMATS)),
    durationText: text(120),
    durationHours: optionalNumber(z.coerce.number().min(0).max(10000)),
    location: text(200),
    timezone: text(60),
    scheduleText: text(500),
    startDate: dateOnly,
    endDate: dateOnly,
    seatLimit: optionalNumber(z.coerce.number().int().min(1).max(100000)),
    tools: text(500),
    prerequisites: text(5000),
    eligibility: text(5000),
    learningOutcomes: z.array(z.string().trim().min(1).max(300)).max(8, "Use at most 8 outcomes").default([]),
    assessmentInfo: text(5000),
    completionCriteria: text(5000),
    certificateWording: text(2000),
    affiliationText: text(2000),
    trainerDetails: text(5000),
    supportDetails: text(2000),
    feeMode: z.enum(keysOf(FEE_MODES)),
    feeAmount: optionalNumber(z.coerce.number().min(0).max(100000000)),
    feeCurrency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code").default("INR"),
    feeTaxNote: text(300),
    feeIncludes: text(500),
    cancellationTerms: text(5000),
    availability: z.enum(keysOf(AVAILABILITY)),
    ctaType: z.enum(keysOf(CTA_TYPES)),
    isFeatured: z.boolean().default(false),
    /** Display order (migration 007): lower first, 0 = default order. Omitted before the migration. */
    sortOrder: z.coerce.number().int("Use a whole number").min(0, "Use 0 or more").max(9999, "Use at most 9999").optional(),
    tags: text(300),
    imageMediaId: idOrNull,
    seoTitle: text(70),
    seoDescription: text(170),
    canonicalUrl: optionalHref,
    lastReviewedAt: dateOnly,
    nextReviewDate: dateOnly,
    ownerId: idOrNull,
    modules: z.array(courseModuleSchema).max(60).default([]),
  })
  .refine((c) => c.feeMode !== "fixed" || c.feeAmount != null, { path: ["feeAmount"], message: "Enter the approved fee or choose “Request details”" })
  .refine((c) => !c.startDate || !c.endDate || c.endDate >= c.startDate, { path: ["endDate"], message: "End date must be after the start date" });
export type CourseInput = z.infer<typeof courseSchema>;

export const categorySchema = z.object({
  name: reqText("Name", 120),
  slug: slugSchema,
  description: text(500),
  sortOrder: z.coerce.number().int().min(-1000).max(1000).default(0),
  isActive: z.boolean().default(true),
});
export type CategoryInput = z.infer<typeof categorySchema>;

export const articleSchema = z.object({
  title: reqText("Title", 200),
  slug: slugSchema,
  excerpt: reqText("Excerpt", 500),
  body: reqText("Body", 100000),
  category: z.enum(keysOf(INSIGHT_CATEGORIES)),
  authorName: reqText("Author", 120),
  coverMediaId: idOrNull,
  relatedCourseId: idOrNull,
  seoTitle: text(70),
  seoDescription: text(170),
  nextReviewDate: dateOnly,
  ownerId: idOrNull,
});
export type ArticleInput = z.infer<typeof articleSchema>;

export { pageSectionSchema } from "@/lib/content/sections";

/** Paths used by fixed site routes; custom pages cannot take these slugs. */
export const RESERVED_PAGE_SLUGS = [
  "home", "courses", "corporate-training", "college-partnerships", "projects-workshops", "about", "insights", "contact",
  "privacy", "terms", "admin", "api", "media", "preview", "learner-login", "sitemap", "robots", "course-detail",
  "insight-detail", "opengraph-image", "favicon", "_next", "static", "public", "login", "search",
] as const;

export const pageSchema = z.object({
  title: reqText("Title", 200),
  /** Only for custom pages (system page slugs are fixed and ignored). */
  slug: slugSchema
    .max(120)
    .refine((v) => !(RESERVED_PAGE_SLUGS as readonly string[]).includes(v), "That address is used by a built-in page. Choose another.")
    .optional(),
  heroEyebrow: text(120),
  heroHeading: text(200),
  heroBody: text(2000),
  heroCtaLabel: text(80),
  // Hero buttons accept the same links as section buttons: paths, #anchors, link tokens, https:// URLs.
  heroCtaHref: sectionHref,
  heroSecondaryLabel: text(80),
  heroSecondaryHref: sectionHref,
  heroMediaId: idOrNull,
  seoTitle: text(70),
  seoDescription: text(170),
  nextReviewDate: dateOnly,
  ownerId: idOrNull,
  sections: z.array(pageSectionSchemaLocal).max(30).default([]),
});
export type PageInput = z.infer<typeof pageSchema>;

export const workflowActionSchema = z.object({
  action: z.enum(["submit", "approve", "return", "publish", "schedule", "unpublish", "archive", "restore"]),
  publishAt: z.iso.datetime({ offset: true }).optional(),
  comment: z.string().trim().max(1000).optional(),
});
export type WorkflowActionInput = z.infer<typeof workflowActionSchema>;

export const revisionDecisionSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  comment: z.string().trim().max(1000).optional(),
});

export { navigationSchema, type NavItem } from "@/lib/validation/navigation";

export const settingsUpdateSchema = z.object({
  values: z.record(z.string().max(100), z.string().max(5000).nullable()),
});

export const userCreateSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address")),
  name: reqText("Name", 120),
  roleIds: z.array(z.number().int().positive()).min(1, "Assign at least one role"),
});

export const userUpdateSchema = z.object({
  name: reqText("Name", 120).optional(),
  status: z.enum(["active", "deactivated"]).optional(),
  roleIds: z.array(z.number().int().positive()).min(1, "Assign at least one role").optional(),
  resetMfa: z.boolean().optional(),
});

export const roleCreateSchema = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]{2,49}$/, "Use 3–50 lowercase letters, numbers or underscores"),
  name: reqText("Name", 100),
  description: text(255),
});

export const rolePermissionsSchema = z.object({
  permissions: z.array(z.enum(PERMISSIONS)),
});

export const enquiryUpdateSchema = z.object({
  status: z.enum(keysOf(ENQUIRY_STATUSES)).optional(),
  assignedTo: z.number().int().positive().nullable().optional(),
  /** Follow-up reminder date (YYYY-MM-DD) or null to clear. */
  followUpAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date")
    .refine((v) => !Number.isNaN(Date.parse(v)), "Use a valid date")
    .nullable()
    .optional(),
});

export const noteSchema = z.object({ note: reqText("Note", 4000) });

export const dataRequestUpdateSchema = z.object({
  status: z.enum(keysOf(DATA_REQUEST_STATUSES)).optional(),
  assignedTo: z.number().int().positive().nullable().optional(),
  resolutionNote: z.string().trim().max(4000).optional(),
});

export const dataRequestActionSchema = z.object({
  action: z.enum(["withdraw_marketing", "erase"]),
  confirmEmail: z.string().trim().toLowerCase().max(254),
});

export const mediaMetaSchema = z.object({
  altText: reqText("Alt text", 300),
  usageRights: text(300),
});
