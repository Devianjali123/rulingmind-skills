import "server-only";
import { cache } from "react";
import { limitClause, likeContains, query, queryOne } from "@/lib/db";
import { LIVE_SQL } from "@/lib/content/workflow";
import { AVAILABILITY, FORMATS, LEVELS, PROGRAMME_TYPES } from "@/lib/validation/options";
import { hasSiteChromeSchema } from "@/services/schema-features";
import type { CourseCardData, CourseDetail, CategorySummary } from "@/types";

/** Editor-set display order first (migration 007); 0 for every course keeps the default order. */
const orderPrefix = async () => ((await hasSiteChromeSchema()) ? "c.sort_order ASC, " : "");

/** Public, read-only catalogue queries. Only live (published/scheduled-due) courses. */

export interface CatalogueFilters {
  q?: string;
  category?: string;
  level?: string;
  format?: string;
  availability?: string;
  type?: string;
  page?: number;
}

export const CATALOGUE_PAGE_SIZE = 9;

const CARD_COLUMNS = `c.id, c.slug, c.title, c.summary, c.level, c.delivery_format, c.duration_text, c.availability,
  c.fee_mode, c.fee_amount, c.fee_currency, c.start_date, c.is_featured, c.programme_type,
  cat.name AS category_name, cat.slug AS category_slug,
  m.file_name AS image_file, m.alt_text AS image_alt`;

type CardRow = {
  id: number; slug: string; title: string; summary: string; level: string; delivery_format: string;
  duration_text: string | null; availability: string; fee_mode: string; fee_amount: number | null;
  fee_currency: string; start_date: string | null; is_featured: number; programme_type: string;
  category_name: string | null; category_slug: string | null; image_file: string | null; image_alt: string | null;
};

function toCard(r: CardRow): CourseCardData {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    summary: r.summary,
    level: r.level as keyof typeof LEVELS,
    format: r.delivery_format as keyof typeof FORMATS,
    durationText: r.duration_text,
    availability: r.availability as keyof typeof AVAILABILITY,
    fee: r.fee_mode === "fixed" && r.fee_amount != null ? { amount: Number(r.fee_amount), currency: r.fee_currency } : null,
    startDate: r.start_date,
    featured: r.is_featured === 1,
    programmeType: r.programme_type as keyof typeof PROGRAMME_TYPES,
    category: r.category_name ? { name: r.category_name, slug: r.category_slug! } : null,
    image: r.image_file ? { src: `/media/${r.image_file}`, alt: r.image_alt ?? "" } : null,
  };
}

const inMap = (map: Record<string, string>, v?: string) => (v && v in map ? v : undefined);

export async function searchCourses(f: CatalogueFilters): Promise<{ items: CourseCardData[]; total: number; page: number; pageCount: number }> {
  const where = [LIVE_SQL("c")];
  const params: (string | number)[] = [];
  const q = f.q?.trim().slice(0, 100);
  if (q) {
    where.push("(c.title LIKE ? OR c.summary LIKE ? OR c.tags LIKE ? OR cat.name LIKE ?)");
    const pat = likeContains(q);
    params.push(pat, pat, pat, pat);
  }
  if (f.category) {
    where.push("cat.slug = ?");
    params.push(f.category.slice(0, 120));
  }
  const level = inMap(LEVELS, f.level);
  if (level) {
    where.push("c.level = ?");
    params.push(level);
  }
  const format = inMap(FORMATS, f.format);
  if (format) {
    where.push("c.delivery_format = ?");
    params.push(format);
  }
  const availability = inMap(AVAILABILITY, f.availability);
  if (availability) {
    where.push("c.availability = ?");
    params.push(availability);
  }
  const type = inMap(PROGRAMME_TYPES, f.type);
  if (type) {
    where.push("c.programme_type = ?");
    params.push(type);
  }
  const from = `FROM courses c
    LEFT JOIN course_categories cat ON cat.id = c.category_id
    LEFT JOIN media_assets m ON m.id = c.image_media_id
    WHERE ${where.join(" AND ")}`;
  const [{ n }] = await query<{ n: number }>(`SELECT COUNT(*) AS n ${from}`, params);
  const total = Number(n);
  const pageCount = Math.max(1, Math.ceil(total / CATALOGUE_PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.trunc(f.page || 1)), pageCount);
  // Handoff default ordering: featured first, then confirmed upcoming start dates.
  const rows = await query<CardRow>(
    `SELECT ${CARD_COLUMNS} ${from}
     ORDER BY ${await orderPrefix()}c.is_featured DESC, (c.start_date IS NULL) ASC, c.start_date ASC, c.title ASC
     ${limitClause(CATALOGUE_PAGE_SIZE, (page - 1) * CATALOGUE_PAGE_SIZE)}`,
    params
  );
  return { items: rows.map(toCard), total, page, pageCount };
}

/** Featured, approved and active (open or interest-only) programmes for the home page. */
export async function getFeaturedCourses(limit = 6): Promise<CourseCardData[]> {
  const rows = await query<CardRow>(
    `SELECT ${CARD_COLUMNS} FROM courses c
       LEFT JOIN course_categories cat ON cat.id = c.category_id
       LEFT JOIN media_assets m ON m.id = c.image_media_id
      WHERE ${LIVE_SQL("c")} AND c.is_featured = 1 AND c.availability IN ('open','interest_only')
      ORDER BY ${await orderPrefix()}(c.start_date IS NULL) ASC, c.start_date ASC, c.title ASC ${limitClause(limit)}`
  );
  return rows.map(toCard);
}

export async function getCoursesByTypes(types: string[], limit = 24): Promise<CourseCardData[]> {
  const valid = types.filter((t) => t in PROGRAMME_TYPES);
  if (!valid.length) return [];
  const rows = await query<CardRow>(
    `SELECT ${CARD_COLUMNS} FROM courses c
       LEFT JOIN course_categories cat ON cat.id = c.category_id
       LEFT JOIN media_assets m ON m.id = c.image_media_id
      WHERE ${LIVE_SQL("c")} AND c.programme_type IN (${valid.map(() => "?").join(", ")})
      ORDER BY ${await orderPrefix()}(c.start_date IS NULL) ASC, c.start_date ASC, c.title ASC ${limitClause(limit)}`,
    valid
  );
  return rows.map(toCard);
}

export const getActiveCategories = cache(async (): Promise<CategorySummary[]> => {
  return query<CategorySummary>(
    `SELECT cat.id, cat.slug, cat.name, cat.description,
            (SELECT COUNT(*) FROM courses c WHERE c.category_id = cat.id AND ${LIVE_SQL("c")}) AS course_count
       FROM course_categories cat WHERE cat.is_active = 1 ORDER BY cat.sort_order, cat.name`
  );
});

export const getCourseBySlug = cache(async (slug: string): Promise<CourseDetail | null> => {
  if (!/^[a-z0-9-]{1,160}$/.test(slug)) return null;
  const r = await queryOne<Record<string, unknown>>(
    `SELECT c.*, cat.name AS category_name, cat.slug AS category_slug, m.file_name AS image_file, m.alt_text AS image_alt
       FROM courses c
       LEFT JOIN course_categories cat ON cat.id = c.category_id
       LEFT JOIN media_assets m ON m.id = c.image_media_id
      WHERE c.slug = ? AND ${LIVE_SQL("c")}`,
    [slug]
  );
  if (!r) return null;
  const modules = await query<{ title: string; description: string | null; duration_text: string | null }>(
    "SELECT title, description, duration_text FROM course_modules WHERE course_id = ? ORDER BY sort_order, id",
    [r.id as number]
  );
  return courseDetailFromRow(r, modules);
});

/**
 * Builds a course page from a `courses` row joined with its category and image
 * (category_name, category_slug, image_file, image_alt). Also used by the admin preview.
 */
export function courseDetailFromRow(
  r: Record<string, unknown>,
  modules: { title: string; description: string | null; duration_text: string | null }[]
): CourseDetail {
  const card = toCard(r as unknown as CardRow);
  const outcomes = r.learning_outcomes;
  return {
    ...card,
    description: r.description as string | null,
    audience: r.audience as string | null,
    durationHours: r.duration_hours as number | null,
    location: r.location as string | null,
    timezone: r.timezone as string | null,
    scheduleText: r.schedule_text as string | null,
    endDate: r.end_date as string | null,
    seatLimit: r.seat_limit as number | null,
    tools: r.tools as string | null,
    skills: String(r.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 20),
    prerequisites: r.prerequisites as string | null,
    eligibility: r.eligibility as string | null,
    learningOutcomes: Array.isArray(outcomes) ? (outcomes as string[]) : typeof outcomes === "string" ? JSON.parse(outcomes) : [],
    assessmentInfo: r.assessment_info as string | null,
    completionCriteria: r.completion_criteria as string | null,
    certificateWording: r.certificate_wording as string | null,
    affiliationText: r.affiliation_text as string | null,
    trainerDetails: r.trainer_details as string | null,
    supportDetails: r.support_details as string | null,
    feeTaxNote: r.fee_tax_note as string | null,
    feeIncludes: r.fee_includes as string | null,
    cancellationTerms: r.cancellation_terms as string | null,
    ctaType: r.cta_type as CourseDetail["ctaType"],
    seoTitle: r.seo_title as string | null,
    seoDescription: r.seo_description as string | null,
    canonicalUrl: r.canonical_url as string | null,
    lastReviewedAt: r.last_reviewed_at as string | null,
    updatedAt: r.updated_at as Date,
    modules: modules.map((m) => ({ title: m.title, description: m.description, durationText: m.duration_text })),
  };
}

/** Options for the learner enquiry "Programme" select. */
export async function getEnquiryProgrammeOptions(): Promise<{ value: string; label: string }[]> {
  const rows = await query<{ slug: string; title: string }>(
    `SELECT c.slug, c.title FROM courses c WHERE ${LIVE_SQL("c")} AND c.availability <> 'closed' ORDER BY c.title`
  );
  return rows.map((r) => ({ value: r.slug, label: r.title }));
}

export async function getLiveCourseSlugs(): Promise<{ slug: string; updated_at: Date }[]> {
  return query(`SELECT c.slug, c.updated_at FROM courses c WHERE ${LIVE_SQL("c")}`);
}
