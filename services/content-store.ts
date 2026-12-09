import "server-only";
import type { PoolConnection } from "mysql2/promise";
import { conflict, forbidden, notFound, badRequest } from "@/lib/api";
import { isDuplicateKeyError, limitClause, likeContains, query, queryOne, run, withTransaction } from "@/lib/db";
import type { AdminSession } from "@/lib/auth/session";
import { logActivity } from "@/lib/security/audit";
import {
  SENSITIVE_COURSE_FIELDS,
  STATUSES,
  TRANSITIONS,
  canTransition,
  changedFields,
  editMode,
  type ContentStatus,
  type WorkflowAction,
} from "@/lib/content/workflow";
import type { ArticleInput, CourseInput, PageInput } from "@/lib/validation/admin";
import { hasSiteChromeSchema } from "@/services/schema-features";

/**
 * Generic persistence + approval workflow for courses, articles and pages.
 * Column names come only from the fixed maps below (never from user input).
 */
export type EntityType = "course" | "article" | "page";
type Input = CourseInput | ArticleInput | PageInput;
type Row = Record<string, unknown>;

interface EntityConfig {
  table: string;
  label: string;
  columns: Record<string, string>;
  json?: string[];
  bool?: string[];
  sensitive?: readonly string[];
  saveChildren?: (conn: PoolConnection, id: number, input: Row) => Promise<void>;
  loadChildren?: (id: number) => Promise<Row>;
}

const COURSE: EntityConfig = {
  table: "courses",
  label: "Course",
  columns: {
    title: "title", slug: "slug", categoryId: "category_id", programmeType: "programme_type", summary: "summary",
    description: "description", audience: "audience", level: "level", deliveryFormat: "delivery_format",
    durationText: "duration_text", durationHours: "duration_hours", location: "location", timezone: "timezone",
    scheduleText: "schedule_text", startDate: "start_date", endDate: "end_date", seatLimit: "seat_limit",
    tools: "tools", prerequisites: "prerequisites", eligibility: "eligibility", learningOutcomes: "learning_outcomes",
    assessmentInfo: "assessment_info", completionCriteria: "completion_criteria", certificateWording: "certificate_wording",
    affiliationText: "affiliation_text", trainerDetails: "trainer_details", supportDetails: "support_details",
    feeMode: "fee_mode", feeAmount: "fee_amount", feeCurrency: "fee_currency", feeTaxNote: "fee_tax_note",
    feeIncludes: "fee_includes", cancellationTerms: "cancellation_terms", availability: "availability",
    ctaType: "cta_type", isFeatured: "is_featured", tags: "tags", imageMediaId: "image_media_id",
    seoTitle: "seo_title", seoDescription: "seo_description", canonicalUrl: "canonical_url",
    lastReviewedAt: "last_reviewed_at", nextReviewDate: "next_review_date", ownerId: "owner_id",
  },
  json: ["learningOutcomes"],
  bool: ["isFeatured"],
  sensitive: SENSITIVE_COURSE_FIELDS,
  async saveChildren(conn, id, input) {
    // Display order (migration 007). Before the migration the value is not stored.
    if ("sortOrder" in input && (await hasSiteChromeSchema())) {
      await run("UPDATE courses SET sort_order = ? WHERE id = ?", [Number(input.sortOrder) || 0, id], conn);
    }
    await run("DELETE FROM course_modules WHERE course_id = ?", [id], conn);
    const modules = (input.modules as CourseInput["modules"]) ?? [];
    for (const [i, m] of modules.entries()) {
      await run(
        "INSERT INTO course_modules (course_id, sort_order, title, description, duration_text) VALUES (?, ?, ?, ?, ?)",
        [id, i, m.title, m.description, m.durationText],
        conn
      );
    }
  },
  async loadChildren(id) {
    const rows = await query<{ title: string; description: string | null; duration_text: string | null }>(
      "SELECT title, description, duration_text FROM course_modules WHERE course_id = ? ORDER BY sort_order, id",
      [id]
    );
    const order = (await hasSiteChromeSchema()) ? await queryOne<{ sort_order: number }>("SELECT sort_order FROM courses WHERE id = ?", [id]) : null;
    return {
      ...(order ? { sortOrder: Number(order.sort_order) } : {}),
      modules: rows.map((m) => ({ title: m.title, description: m.description, durationText: m.duration_text })),
    };
  },
};

const ARTICLE: EntityConfig = {
  table: "articles",
  label: "Article",
  columns: {
    title: "title", slug: "slug", excerpt: "excerpt", body: "body", category: "category", authorName: "author_name",
    coverMediaId: "cover_media_id", relatedCourseId: "related_course_id", seoTitle: "seo_title",
    seoDescription: "seo_description", nextReviewDate: "next_review_date", ownerId: "owner_id",
  },
};

const PAGE: EntityConfig = {
  table: "pages",
  label: "Page",
  columns: {
    title: "title", heroHeading: "hero_heading", heroBody: "hero_body", heroCtaLabel: "hero_cta_label",
    heroCtaHref: "hero_cta_href", heroMediaId: "hero_media_id", seoTitle: "seo_title",
    seoDescription: "seo_description", nextReviewDate: "next_review_date", ownerId: "owner_id",
  },
  async saveChildren(conn, id, input) {
    // Custom pages may change their address; the WHERE clause keeps system page slugs fixed.
    if (typeof input.slug === "string" && input.slug) {
      await run("UPDATE pages SET slug = ? WHERE id = ? AND page_kind = 'custom'", [input.slug, id], conn);
    }
    // Hero eyebrow and second button (migration 007). Before the migration they are not stored.
    if (await hasSiteChromeSchema()) {
      await run(
        "UPDATE pages SET hero_eyebrow = ?, hero_secondary_label = ?, hero_secondary_href = ? WHERE id = ?",
        [(input.heroEyebrow as string) ?? null, (input.heroSecondaryLabel as string) ?? null, (input.heroSecondaryHref as string) ?? null, id],
        conn
      );
    }
    await run("DELETE FROM page_sections WHERE page_id = ?", [id], conn);
    const sections = (input.sections as PageInput["sections"]) ?? [];
    for (const [i, s] of sections.entries()) {
      await run(
        `INSERT INTO page_sections (page_id, section_type, section_key, eyebrow, heading, body, cta_label, cta_href, media_id, sort_order, is_visible, background, content)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, s.type, s.sectionKey, s.eyebrow, s.heading, s.body, s.ctaLabel, s.ctaHref, s.mediaId, i, s.isVisible ? 1 : 0, s.background, JSON.stringify(s.content)],
        conn
      );
    }
  },
  async loadChildren(id) {
    const page = await queryOne<{ slug: string; page_kind: string; hero_eyebrow?: string | null; hero_secondary_label?: string | null; hero_secondary_href?: string | null }>(
      (await hasSiteChromeSchema())
        ? "SELECT slug, page_kind, hero_eyebrow, hero_secondary_label, hero_secondary_href FROM pages WHERE id = ?"
        : "SELECT slug, page_kind FROM pages WHERE id = ?",
      [id]
    );
    const rows = await query<Row>(
      `SELECT section_type, section_key, eyebrow, heading, body, cta_label, cta_href, media_id, is_visible, background, content
         FROM page_sections WHERE page_id = ? ORDER BY sort_order, id`,
      [id]
    );
    return {
      ...(page?.page_kind === "custom" ? { slug: page.slug } : {}),
      ...(page && "hero_eyebrow" in page
        ? { heroEyebrow: page.hero_eyebrow ?? null, heroSecondaryLabel: page.hero_secondary_label ?? null, heroSecondaryHref: page.hero_secondary_href ?? null }
        : {}),
      sections: rows.map((s) => ({
        type: s.section_type, sectionKey: s.section_key, eyebrow: s.eyebrow, heading: s.heading, body: s.body,
        ctaLabel: s.cta_label, ctaHref: s.cta_href, mediaId: s.media_id, isVisible: s.is_visible === 1,
        background: s.background, content: typeof s.content === "string" ? JSON.parse(s.content) : (s.content ?? { items: [] }),
      })),
    };
  },
};

export const ENTITIES: Record<EntityType, EntityConfig> = { course: COURSE, article: ARTICLE, page: PAGE };

function toDbValues(cfg: EntityConfig, input: Row): { cols: string[]; values: (string | number | null)[] } {
  const cols: string[] = [];
  const values: (string | number | null)[] = [];
  for (const [key, col] of Object.entries(cfg.columns)) {
    if (!(key in input)) continue;
    let v = input[key] as unknown;
    if (cfg.json?.includes(key)) v = JSON.stringify(v ?? []);
    else if (cfg.bool?.includes(key)) v = v ? 1 : 0;
    cols.push(col);
    values.push((v ?? null) as string | number | null);
  }
  return { cols, values };
}

/** A saved editor payload (e.g. a pending revision) as database column values, for previews. */
export function inputAsRow(type: EntityType, input: Row): Row {
  const { cols, values } = toDbValues(ENTITIES[type], input);
  return Object.fromEntries(cols.map((c, i) => [c, values[i]]));
}

function fromDbRow(cfg: EntityConfig, row: Row): Row {
  const out: Row = {};
  for (const [key, col] of Object.entries(cfg.columns)) {
    let v = row[col];
    if (cfg.json?.includes(key)) v = typeof v === "string" ? JSON.parse(v) : (v ?? []);
    else if (cfg.bool?.includes(key)) v = v === 1 || v === true;
    out[key] = v ?? null;
  }
  return out;
}

export interface EntityRecord {
  id: number;
  status: ContentStatus;
  publishAt: Date | null;
  publishedAt: Date | null;
  reviewComment: string | null;
  slug: string | null;
  updatedAt: Date;
  approvedAt: Date | null;
  data: Row; // camelCase editable fields + children
  pendingRevision: { id: number; data: Row; changedFields: string[]; sensitiveFields: string[]; submittedAt: Date; submittedBy: string | null } | null;
}

export async function getEntity(type: EntityType, id: number): Promise<EntityRecord | null> {
  const cfg = ENTITIES[type];
  const row = await queryOne<Row>(`SELECT * FROM ${cfg.table} WHERE id = ?`, [id]);
  if (!row) return null;
  const data = { ...fromDbRow(cfg, row), ...(cfg.loadChildren ? await cfg.loadChildren(id) : {}) };
  const rev = await queryOne<Row>(
    `SELECT r.id, r.data, r.changed_fields, r.sensitive_fields, r.submitted_at, u.name AS submitted_by_name
       FROM content_revisions r LEFT JOIN admin_users u ON u.id = r.submitted_by
      WHERE r.entity_type = ? AND r.entity_id = ? AND r.status = 'pending'
      ORDER BY r.id DESC LIMIT 1`,
    [type, id]
  );
  return {
    id,
    status: row.status as ContentStatus,
    publishAt: (row.publish_at as Date) ?? null,
    publishedAt: (row.published_at as Date) ?? null,
    reviewComment: (row.review_comment as string) ?? null,
    slug: (row.slug as string) ?? null,
    updatedAt: row.updated_at as Date,
    approvedAt: (row.approved_at as Date) ?? null,
    data,
    pendingRevision: rev
      ? {
          id: rev.id as number,
          data: rev.data as Row,
          changedFields: rev.changed_fields as string[],
          sensitiveFields: rev.sensitive_fields as string[],
          submittedAt: rev.submitted_at as Date,
          submittedBy: (rev.submitted_by_name as string) ?? null,
        }
      : null,
  };
}

export interface EntityListItem {
  id: number;
  title: string;
  slug: string | null;
  status: ContentStatus;
  publish_at: Date | null;
  updated_at: Date;
  pending_revisions: number;
}

export async function listEntities(
  type: EntityType,
  opts: { q?: string; status?: string; page?: number; pageSize?: number }
): Promise<{ items: EntityListItem[]; total: number }> {
  const cfg = ENTITIES[type];
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (opts.q) {
    where.push("t.title LIKE ?");
    params.push(likeContains(opts.q));
  }
  if (opts.status && (STATUSES as readonly string[]).includes(opts.status)) {
    where.push("t.status = ?");
    params.push(opts.status);
  }
  const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const pageSize = opts.pageSize ?? 20;
  const page = Math.max(1, opts.page ?? 1);
  const items = await query<EntityListItem>(
    `SELECT t.id, t.title, t.slug, t.status, t.publish_at, t.updated_at,
            (SELECT COUNT(*) FROM content_revisions r WHERE r.entity_type = ? AND r.entity_id = t.id AND r.status = 'pending') AS pending_revisions
       FROM ${cfg.table} t ${w}
      ORDER BY t.updated_at DESC ${limitClause(pageSize, (page - 1) * pageSize)}`,
    [type, ...params]
  );
  const [{ n }] = await query<{ n: number }>(`SELECT COUNT(*) AS n FROM ${cfg.table} t ${w}`, params);
  return { items, total: Number(n) };
}

function slugConflict(err: unknown): never {
  if (isDuplicateKeyError(err)) throw conflict("That slug is already in use. Choose another.");
  throw err;
}

export async function createEntity(type: EntityType, input: Input, session: AdminSession): Promise<number> {
  const cfg = ENTITIES[type];
  const { cols, values } = toDbValues(cfg, input as Row);
  if (type === "page") {
    // Only custom pages can be created; built-in pages are fixed to site routes.
    const slug = (input as Row).slug;
    if (typeof slug !== "string" || !slug) throw badRequest("Choose a web address for the new page", { slug: "Web address is required" });
    cols.push("slug", "page_kind");
    values.push(slug, "custom");
  }
  try {
    const id = await withTransaction(async (conn) => {
      const res = await run(
        `INSERT INTO ${cfg.table} (${cols.join(", ")}, status, created_by, updated_by) VALUES (${cols.map(() => "?").join(", ")}, 'draft', ?, ?)`,
        [...values, session.user.id, session.user.id],
        conn
      );
      if (cfg.saveChildren) await cfg.saveChildren(conn, res.insertId, input as Row);
      await logActivity(session.user.id, `${type}.create`, `Created ${cfg.label.toLowerCase()} “${(input as Row).title}”`, {
        entityType: type, entityId: res.insertId, conn,
      });
      return res.insertId;
    });
    return id;
  } catch (err) {
    slugConflict(err);
  }
}

async function applyUpdate(
  conn: PoolConnection,
  type: EntityType,
  id: number,
  input: Row,
  actorId: number,
  extra: { sql: string; params: (string | number | null)[] } = { sql: "", params: [] }
) {
  const cfg = ENTITIES[type];
  const { cols, values } = toDbValues(cfg, input);
  await run(
    `UPDATE ${cfg.table} SET ${cols.map((c) => `${c} = ?`).join(", ")}, updated_by = ?${extra.sql} WHERE id = ?`,
    [...values, actorId, ...extra.params, id],
    conn
  );
  if (cfg.saveChildren) await cfg.saveChildren(conn, id, input);
}

export type UpdateOutcome = "updated" | "updated_reset_to_draft" | "revision_submitted";

export async function updateEntity(type: EntityType, id: number, input: Input, session: AdminSession): Promise<UpdateOutcome> {
  const cfg = ENTITIES[type];
  const current = await getEntity(type, id);
  if (!current) throw notFound();
  const mode = editMode(current.status, session.permissions);
  const title = (input as Row).title as string;

  if (mode === "locked") {
    if (current.status === "in_review") throw conflict("This item is awaiting review. An approver must approve it or return it to draft before it can be edited.");
    if (current.status === "archived") throw conflict("Restore this item to draft before editing.");
    throw forbidden();
  }

  if (mode === "revision") {
    const changed = changedFields(current.data, input as Row);
    if (!changed.length && !current.pendingRevision) return "revision_submitted";
    const sensitive = changed.filter((f) => (cfg.sensitive ?? []).includes(f));
    await withTransaction(async (conn) => {
      await run(
        "UPDATE content_revisions SET status = 'superseded' WHERE entity_type = ? AND entity_id = ? AND status = 'pending'",
        [type, id],
        conn
      );
      await run(
        `INSERT INTO content_revisions (entity_type, entity_id, data, changed_fields, sensitive_fields, submitted_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [type, id, JSON.stringify(input), JSON.stringify(changed), JSON.stringify(sensitive), session.user.id],
        conn
      );
      await logActivity(session.user.id, `${type}.revision_submit`, `Submitted changes to live ${cfg.label.toLowerCase()} “${title}” for approval`, {
        entityType: type, entityId: id, metadata: { changed, sensitive, supersededPrevious: Boolean(current.pendingRevision) }, conn,
      });
    });
    return "revision_submitted";
  }

  const resetToDraft = mode === "direct_reset_to_draft";
  try {
    await withTransaction(async (conn) => {
      await applyUpdate(
        conn, type, id, input as Row, session.user.id,
        resetToDraft ? { sql: ", status = 'draft', approved_by = NULL, approved_at = NULL", params: [] } : undefined
      );
      await logActivity(
        session.user.id,
        `${type}.update`,
        `${resetToDraft ? "Edited approved" : current.status === "draft" ? "Edited" : "Edited live (approver)"} ${cfg.label.toLowerCase()} “${title}”`,
        { entityType: type, entityId: id, metadata: { changed: changedFields(current.data, input as Row), statusBefore: current.status }, conn }
      );
    });
  } catch (err) {
    slugConflict(err);
  }
  return resetToDraft ? "updated_reset_to_draft" : "updated";
}

export async function transitionEntity(
  type: EntityType,
  id: number,
  action: WorkflowAction,
  session: AdminSession,
  opts: { publishAt?: string; comment?: string } = {}
): Promise<ContentStatus> {
  const cfg = ENTITIES[type];
  const current = await queryOne<{ status: ContentStatus; title: string }>(`SELECT status, title FROM ${cfg.table} WHERE id = ?`, [id]);
  if (!current) throw notFound();
  if (!canTransition(action, current.status, session.permissions)) {
    if (!session.permissions.has(TRANSITIONS[action].permission)) throw forbidden();
    throw conflict(`Cannot ${TRANSITIONS[action].label.toLowerCase()} an item that is ${current.status.replace("_", " ")}.`);
  }
  const to = TRANSITIONS[action].to;
  const sets: string[] = ["status = ?", "updated_by = ?"];
  const params: (string | number | Date | null)[] = [to, session.user.id];

  switch (action) {
    case "submit":
      sets.push("submitted_by = ?", "submitted_at = UTC_TIMESTAMP()", "review_comment = NULL");
      params.push(session.user.id);
      break;
    case "approve":
      sets.push("approved_by = ?", "approved_at = UTC_TIMESTAMP()", "review_comment = ?");
      params.push(session.user.id, opts.comment || null);
      break;
    case "return":
      if (!opts.comment) throw badRequest("Add a comment explaining what needs to change");
      sets.push("review_comment = ?", "approved_by = NULL", "approved_at = NULL");
      params.push(opts.comment);
      break;
    case "publish":
      sets.push("publish_at = NULL", "published_at = UTC_TIMESTAMP()", "archived_at = NULL");
      break;
    case "schedule": {
      const when = opts.publishAt ? new Date(opts.publishAt) : null;
      if (!when || when.getTime() <= Date.now()) throw badRequest("Choose a future date and time to publish");
      sets.push("publish_at = ?", "published_at = ?");
      params.push(when, when);
      break;
    }
    case "unpublish":
      sets.push("publish_at = NULL");
      break;
    case "archive":
      sets.push("archived_at = UTC_TIMESTAMP()");
      if (type === "course") sets.push("is_featured = 0");
      break;
    case "restore":
      sets.push("archived_at = NULL", "approved_by = NULL", "approved_at = NULL");
      break;
  }
  await withTransaction(async (conn) => {
    await run(`UPDATE ${cfg.table} SET ${sets.join(", ")} WHERE id = ?`, [...params, id], conn);
    await logActivity(session.user.id, `${type}.${action}`, `${TRANSITIONS[action].label}: ${cfg.label.toLowerCase()} “${current.title}”`, {
      entityType: type, entityId: id, metadata: { from: current.status, to, comment: opts.comment, publishAt: opts.publishAt }, conn,
    });
  });
  return to;
}

export interface PendingReviewItem {
  kind: "item" | "revision";
  entity_type: EntityType;
  entity_id: number;
  revision_id: number | null;
  title: string;
  submitted_at: Date | null;
  submitted_by: string | null;
  sensitive_fields: string[] | null;
}

/** Approval queue: items in review + pending revisions of live content. */
export async function listPendingReviews(): Promise<PendingReviewItem[]> {
  const items: PendingReviewItem[] = [];
  for (const type of ["course", "article", "page"] as EntityType[]) {
    const cfg = ENTITIES[type];
    const rows = await query<Row>(
      `SELECT t.id, t.title, t.submitted_at, u.name AS submitted_by FROM ${cfg.table} t
         LEFT JOIN admin_users u ON u.id = t.submitted_by WHERE t.status = 'in_review' ORDER BY t.submitted_at`
    );
    for (const r of rows)
      items.push({ kind: "item", entity_type: type, entity_id: r.id as number, revision_id: null, title: r.title as string, submitted_at: r.submitted_at as Date, submitted_by: r.submitted_by as string, sensitive_fields: null });
    const revs = await query<Row>(
      `SELECT r.id, r.entity_id, r.submitted_at, r.sensitive_fields, t.title, u.name AS submitted_by
         FROM content_revisions r JOIN ${cfg.table} t ON t.id = r.entity_id
         LEFT JOIN admin_users u ON u.id = r.submitted_by
        WHERE r.entity_type = ? AND r.status = 'pending' ORDER BY r.submitted_at`,
      [type]
    );
    for (const r of revs)
      items.push({ kind: "revision", entity_type: type, entity_id: r.entity_id as number, revision_id: r.id as number, title: r.title as string, submitted_at: r.submitted_at as Date, submitted_by: r.submitted_by as string, sensitive_fields: r.sensitive_fields as string[] });
  }
  return items.sort((a, b) => new Date(a.submitted_at ?? 0).getTime() - new Date(b.submitted_at ?? 0).getTime());
}

export async function decideRevision(revisionId: number, decision: "approve" | "reject", session: AdminSession, comment?: string) {
  if (!session.permissions.has("content.approve")) throw forbidden();
  const rev = await queryOne<{ entity_type: EntityType; entity_id: number; data: Row; status: string; changed_fields: string[] }>(
    "SELECT entity_type, entity_id, data, status, changed_fields FROM content_revisions WHERE id = ?",
    [revisionId]
  );
  if (!rev) throw notFound();
  if (rev.status !== "pending") throw conflict("This revision has already been decided");
  if (decision === "reject" && !comment) throw badRequest("Add a comment explaining why the change was rejected");
  const cfg = ENTITIES[rev.entity_type];
  try {
    await withTransaction(async (conn) => {
      if (decision === "approve") {
        await applyUpdate(conn, rev.entity_type, rev.entity_id, rev.data, session.user.id, {
          sql: ", approved_by = ?, approved_at = UTC_TIMESTAMP()",
          params: [session.user.id],
        });
      }
      await run(
        "UPDATE content_revisions SET status = ?, reviewed_by = ?, reviewed_at = UTC_TIMESTAMP(), review_comment = ? WHERE id = ?",
        [decision === "approve" ? "approved" : "rejected", session.user.id, comment || null, revisionId],
        conn
      );
      await logActivity(session.user.id, `${rev.entity_type}.revision_${decision}`, `${decision === "approve" ? "Approved" : "Rejected"} changes to ${cfg.label.toLowerCase()} “${(rev.data.title as string) ?? rev.entity_id}”`, {
        entityType: rev.entity_type, entityId: rev.entity_id, metadata: { revisionId, changed: rev.changed_fields, comment }, conn,
      });
    });
  } catch (err) {
    slugConflict(err);
  }
  return rev;
}

/** Edit, approval and publication history for one item (from the activity log), newest first. */
export async function listEntityHistory(type: EntityType | "enquiry", id: number, limit = 30) {
  return query<{ id: number; action: string; summary: string; created_at: Date; admin_name: string | null }>(
    `SELECT l.id, l.action, l.summary, l.created_at, u.name AS admin_name
       FROM admin_activity_logs l LEFT JOIN admin_users u ON u.id = l.admin_user_id
      WHERE l.entity_type = ? AND l.entity_id = ?
      ORDER BY l.id DESC ${limitClause(limit, 0)}`,
    [type, String(id)]
  );
}
