import "server-only";
import crypto from "node:crypto";
import { badRequest, notFound } from "@/lib/api";
import { isDuplicateKeyError, limitClause, likeContains, query, queryOne, run, withTransaction } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { sendMail } from "@/lib/email";
import { makeReference } from "@/lib/auth/crypto";
import type { AdminSession } from "@/lib/auth/session";
import { logActivity } from "@/lib/security/audit";
import { hashEmail } from "@/lib/security/request";
import { LIVE_SQL } from "@/lib/content/workflow";
import type { EnquiryInput } from "@/lib/validation/enquiry";
import { ENQUIRY_FORM_TYPES, ENQUIRY_STATUSES, labelFor } from "@/lib/validation/options";
import { getPublicSettings, getSettingValue } from "@/services/settings";

/** Minimum time a human needs to fill a form; faster submissions are flagged. */
const MIN_FILL_MS = 2500;
const DUPLICATE_WINDOW_HOURS = 24;

interface Normalised {
  name: string;
  email: string;
  phone: string | null;
  organisation: string | null;
  message: string | null;
  details: Record<string, unknown>;
  courseSlug: string | null;
  marketingConsent: boolean;
}

function normalise(input: EnquiryInput): Normalised {
  switch (input.formType) {
    case "learner":
      return {
        name: input.name, email: input.email, phone: input.phone ?? null, organisation: null, message: input.message ?? null,
        details: { programme: input.programme, experienceLevel: input.experienceLevel, preferredMode: input.preferredMode, callbackRequested: input.callbackRequested },
        courseSlug: input.programme && input.programme !== "not_sure" ? input.programme : null,
        marketingConsent: input.marketingConsent,
      };
    case "corporate":
      return {
        name: input.contactName, email: input.workEmail, phone: null, organisation: input.organisation, message: input.businessContext ?? null,
        details: { teamSize: input.teamSize, topics: input.topics, desiredOutcomes: input.desiredOutcomes, preferredMode: input.preferredMode, preferredPeriod: input.preferredPeriod },
        courseSlug: null, marketingConsent: input.marketingConsent,
      };
    case "college":
      return {
        name: input.coordinatorName, email: input.workEmail, phone: input.phone ?? null, organisation: input.institution, message: input.message ?? null,
        details: { learnerGroup: input.learnerGroup, groupSize: input.groupSize, enquiryType: input.enquiryType, topic: input.topic, preferredDates: input.preferredDates },
        courseSlug: null, marketingConsent: input.marketingConsent,
      };
    case "general":
      return {
        name: input.name, email: input.email, phone: null, organisation: null, message: input.message,
        details: { enquiryType: input.enquiryType }, courseSlug: null, marketingConsent: false,
      };
  }
}

export interface CreateEnquiryResult {
  reference: string;
  duplicate: boolean;
}

export async function createEnquiry(input: EnquiryInput, ctx: { ipHash: string | null; now?: number }): Promise<CreateEnquiryResult> {
  const n = normalise(input);
  const now = ctx.now ?? Date.now();
  const honeypot = Boolean(input.website && input.website.trim());
  const tooFast = input.startedAt !== undefined && now - input.startedAt < MIN_FILL_MS;

  // 1. Idempotency: the same form instance submitted twice returns the original reference.
  const sameKey = await queryOne<{ reference: string }>("SELECT reference FROM enquiries WHERE submission_key = ?", [input.submissionKey]);
  if (sameKey) return { reference: sameKey.reference, duplicate: true };

  // 2. Identical content from the same email within 24 h is treated as a duplicate.
  const contentHash = crypto
    .createHash("sha256")
    .update(JSON.stringify([input.formType, n.email, n.message, n.details]))
    .digest("hex");
  const dup = await queryOne<{ reference: string }>(
    `SELECT reference FROM enquiries WHERE content_hash = ? AND created_at > (UTC_TIMESTAMP() - INTERVAL ${DUPLICATE_WINDOW_HOURS} HOUR) LIMIT 1`,
    [contentHash]
  );
  if (dup) return { reference: dup.reference, duplicate: true };

  let courseId: number | null = null;
  if (n.courseSlug) {
    const c = await queryOne<{ id: number }>(`SELECT c.id FROM courses c WHERE c.slug = ? AND ${LIVE_SQL("c")}`, [n.courseSlug]);
    courseId = c?.id ?? null;
    if (!c) n.details.programme = "not_sure";
  }

  const { noticeVersion } = await getPublicSettings();
  const reference = makeReference("ENQ");
  const emailHash = hashEmail(n.email);

  try {
    await withTransaction(async (conn) => {
      const res = await run(
        `INSERT INTO enquiries (reference, enquiry_type, status, name, email, phone, organisation, course_id, message, details,
                                submission_key, content_hash, ip_hash, spam_suspected, source_path, notice_version)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          reference, input.formType, honeypot ? "spam" : "new", n.name, n.email, n.phone, n.organisation, courseId, n.message,
          JSON.stringify(n.details), input.submissionKey, contentHash, ctx.ipHash, honeypot || tooFast ? 1 : 0,
          input.sourcePath ?? null, noticeVersion,
        ],
        conn
      );
      // Purpose-specific consent records (separate, timestamped, versioned).
      await run(
        `INSERT INTO consent_records (email, email_hash, enquiry_id, purpose, granted, notice_version, source_path, ip_hash)
         VALUES (?, ?, ?, 'enquiry_response', 1, ?, ?, ?)`,
        [n.email, emailHash, res.insertId, noticeVersion, input.sourcePath ?? null, ctx.ipHash],
        conn
      );
      if (n.marketingConsent) {
        await run(
          `INSERT INTO consent_records (email, email_hash, enquiry_id, purpose, granted, notice_version, source_path, ip_hash)
           VALUES (?, ?, ?, 'marketing', 1, ?, ?, ?)`,
          [n.email, emailHash, res.insertId, noticeVersion, input.sourcePath ?? null, ctx.ipHash],
          conn
        );
      }
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      const again = await queryOne<{ reference: string }>("SELECT reference FROM enquiries WHERE submission_key = ?", [input.submissionKey]);
      if (again) return { reference: again.reference, duplicate: true };
    }
    throw err;
  }

  if (!honeypot) {
    const notify = await getSettingValue("integrations.enquiry_notify_email");
    if (notify) {
      // No personal data or message contents in the notification.
      await sendMail({
        to: notify,
        subject: `New ${ENQUIRY_FORM_TYPES[input.formType].toLowerCase()} enquiry ${reference}`,
        text: `A new enquiry (${reference}) was received.\n\nReview it in the admin: ${siteUrl()}/admin/enquiries?q=${reference}\n`,
      });
    }
  }
  return { reference, duplicate: false };
}

// ───────────────────────── Admin ─────────────────────────

export interface EnquiryListFilters {
  type?: string;
  status?: string;
  assigned?: string; // "me" | "unassigned" | user id
  q?: string;
  from?: string;
  to?: string;
  page?: number;
  /** "due": follow-up date today or earlier on an enquiry that is still open. */
  followUp?: string;
}

function scopedWhere(session: AdminSession, f: EnquiryListFilters) {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (!session.permissions.has("enquiries.view_all")) {
    where.push("e.assigned_to = ?");
    params.push(session.user.id);
  }
  if (f.type && f.type in ENQUIRY_FORM_TYPES) {
    where.push("e.enquiry_type = ?");
    params.push(f.type);
  }
  if (f.status && f.status in ENQUIRY_STATUSES) {
    where.push("e.status = ?");
    params.push(f.status);
  } else if (f.status !== "all") {
    where.push("e.status <> 'spam'");
  }
  if (f.assigned === "me") {
    where.push("e.assigned_to = ?");
    params.push(session.user.id);
  } else if (f.assigned === "unassigned") {
    where.push("e.assigned_to IS NULL");
  } else if (f.assigned && /^\d+$/.test(f.assigned)) {
    where.push("e.assigned_to = ?");
    params.push(Number(f.assigned));
  }
  if (f.q) {
    const q = f.q.trim().slice(0, 100);
    where.push("(e.reference = ? OR e.name LIKE ? OR e.email LIKE ? OR e.organisation LIKE ?)");
    params.push(q.toUpperCase(), likeContains(q), likeContains(q), likeContains(q));
  }
  if (f.followUp === "due") {
    where.push("e.follow_up_at IS NOT NULL AND e.follow_up_at <= UTC_DATE() AND e.status NOT IN ('closed', 'converted', 'spam')");
  }
  if (f.from && /^\d{4}-\d{2}-\d{2}$/.test(f.from)) {
    where.push("e.created_at >= ?");
    params.push(`${f.from} 00:00:00`);
  }
  if (f.to && /^\d{4}-\d{2}-\d{2}$/.test(f.to)) {
    where.push("e.created_at < (? + INTERVAL 1 DAY)");
    params.push(`${f.to} 00:00:00`);
  }
  return { sql: where.length ? `WHERE ${where.join(" AND ")}` : "", params };
}

export interface EnquiryListItem {
  id: number;
  reference: string;
  enquiry_type: keyof typeof ENQUIRY_FORM_TYPES;
  status: keyof typeof ENQUIRY_STATUSES;
  name: string | null;
  email: string | null;
  organisation: string | null;
  spam_suspected: number;
  created_at: Date;
  follow_up_at: string | null;
  assigned_name: string | null;
}

export async function listEnquiries(session: AdminSession, f: EnquiryListFilters, pageSize = 25) {
  const { sql, params } = scopedWhere(session, f);
  const [{ n }] = await query<{ n: number }>(`SELECT COUNT(*) AS n FROM enquiries e ${sql}`, params);
  const total = Number(n);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, f.page ?? 1), pageCount);
  const items = await query<EnquiryListItem>(
    `SELECT e.id, e.reference, e.enquiry_type, e.status, e.name, e.email, e.organisation, e.spam_suspected, e.created_at,
            e.follow_up_at, u.name AS assigned_name
       FROM enquiries e LEFT JOIN admin_users u ON u.id = e.assigned_to ${sql}
      ORDER BY e.created_at DESC ${limitClause(pageSize, (page - 1) * pageSize)}`,
    params
  );
  return { items, total, page, pageCount };
}

export async function getEnquiry(id: number, session: AdminSession) {
  const e = await queryOne<Record<string, unknown>>(
    `SELECT e.*, u.name AS assigned_name, c.title AS course_title, c.slug AS course_slug
       FROM enquiries e LEFT JOIN admin_users u ON u.id = e.assigned_to LEFT JOIN courses c ON c.id = e.course_id
      WHERE e.id = ?`,
    [id]
  );
  if (!e) return null;
  if (!session.permissions.has("enquiries.view_all") && e.assigned_to !== session.user.id) return null;
  const notes = await query<{ id: number; note: string; created_at: Date; author: string | null }>(
    `SELECT n.id, n.note, n.created_at, u.name AS author FROM enquiry_notes n
       LEFT JOIN admin_users u ON u.id = n.admin_user_id WHERE n.enquiry_id = ? ORDER BY n.created_at`,
    [id]
  );
  const consents = await query<{ purpose: string; granted: number; notice_version: string; created_at: Date; withdrawn_at: Date | null }>(
    "SELECT purpose, granted, notice_version, created_at, withdrawn_at FROM consent_records WHERE enquiry_id = ? ORDER BY id",
    [id]
  );
  return { enquiry: e, notes, consents };
}

export async function updateEnquiry(
  id: number,
  input: { status?: keyof typeof ENQUIRY_STATUSES; assignedTo?: number | null; followUpAt?: string | null },
  session: AdminSession
) {
  const found = await getEnquiry(id, session);
  if (!found) throw notFound();
  const sets: string[] = [];
  const params: (string | number | null)[] = [];
  const changes: Record<string, unknown> = {};
  if (input.status && input.status !== found.enquiry.status) {
    sets.push("status = ?", input.status === "closed" ? "closed_at = UTC_TIMESTAMP()" : "closed_at = NULL");
    params.push(input.status);
    changes.status = { from: found.enquiry.status, to: input.status };
  }
  if (input.assignedTo !== undefined && input.assignedTo !== found.enquiry.assigned_to) {
    if (!session.permissions.has("enquiries.assign")) throw badRequest("You cannot reassign enquiries");
    if (input.assignedTo !== null) {
      const u = await queryOne("SELECT id FROM admin_users WHERE id = ? AND status = 'active'", [input.assignedTo]);
      if (!u) throw badRequest("That staff member is not active");
    }
    sets.push("assigned_to = ?");
    params.push(input.assignedTo);
    changes.assignedTo = { from: found.enquiry.assigned_to, to: input.assignedTo };
  }
  if (input.followUpAt !== undefined) {
    const current = (found.enquiry.follow_up_at as string | null) ?? null; // DATE columns are read as "YYYY-MM-DD"
    if (input.followUpAt !== current) {
      sets.push("follow_up_at = ?");
      params.push(input.followUpAt);
      changes.followUpAt = { from: current, to: input.followUpAt };
    }
  }
  if (!sets.length) return;
  await run(`UPDATE enquiries SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
  const parts: string[] = [];
  if (changes.status) parts.push(`status ${labelFor(ENQUIRY_STATUSES, String(found.enquiry.status))} → ${labelFor(ENQUIRY_STATUSES, input.status)}`);
  if (changes.assignedTo) parts.push(input.assignedTo ? "reassigned" : "unassigned");
  if (changes.followUpAt) parts.push(input.followUpAt ? `follow-up set for ${input.followUpAt}` : "follow-up cleared");
  await logActivity(session.user.id, "enquiry.update", `Updated enquiry ${found.enquiry.reference}: ${parts.join(", ")}`, {
    entityType: "enquiry", entityId: id, metadata: changes,
  });
}

export async function addEnquiryNote(id: number, note: string, session: AdminSession) {
  const found = await getEnquiry(id, session);
  if (!found) throw notFound();
  await run("INSERT INTO enquiry_notes (enquiry_id, admin_user_id, note) VALUES (?, ?, ?)", [id, session.user.id, note]);
  await logActivity(session.user.id, "enquiry.note", `Added a note to enquiry ${found.enquiry.reference}`, { entityType: "enquiry", entityId: id });
}

export async function exportEnquiries(session: AdminSession, f: EnquiryListFilters) {
  const { sql, params } = scopedWhere(session, f);
  const rows = await query<Record<string, unknown>>(
    `SELECT e.reference, e.enquiry_type, e.status, e.created_at, e.name, e.email, e.phone, e.organisation,
            c.title AS course, e.message, e.details, u.name AS assigned_to, e.follow_up_at,
            (SELECT MAX(cr.granted) FROM consent_records cr WHERE cr.enquiry_id = e.id AND cr.purpose = 'marketing' AND cr.withdrawn_at IS NULL) AS marketing_consent
       FROM enquiries e LEFT JOIN admin_users u ON u.id = e.assigned_to LEFT JOIN courses c ON c.id = e.course_id
       ${sql} ORDER BY e.created_at DESC LIMIT 10000`,
    params
  );
  await logActivity(session.user.id, "enquiry.export", `Exported ${rows.length} enquiries to CSV`, {
    entityType: "enquiry", metadata: { filters: f, count: rows.length },
  });
  return rows;
}

export async function listAssignableStaff(): Promise<{ id: number; name: string }[]> {
  return query(
    `SELECT DISTINCT u.id, u.name FROM admin_users u
       JOIN admin_user_roles ur ON ur.admin_user_id = u.id
       JOIN roles r ON r.id = ur.role_id
       LEFT JOIN role_permissions rp ON rp.role_id = r.id
       LEFT JOIN permissions p ON p.id = rp.permission_id
      WHERE u.status = 'active' AND (r.slug = 'super_admin' OR p.slug IN ('enquiries.view_all','enquiries.view_assigned'))
      ORDER BY u.name`
  );
}
