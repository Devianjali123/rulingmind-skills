import "server-only";
import { limitClause, likeContains, query } from "@/lib/db";
import type { AdminSession } from "@/lib/auth/session";

/** Dashboard statistics, reports and audit/security log queries. */

export async function getDashboardStats(session: AdminSession) {
  const p = session.permissions;
  const stats: Record<string, number> = {};
  const scope = p.has("enquiries.view_all") ? "" : " AND assigned_to = ?";
  const scopeParams = p.has("enquiries.view_all") ? [] : [session.user.id];

  if (p.has("enquiries.view_all") || p.has("enquiries.view_assigned")) {
    const [e] = await query<Record<string, number>>(
      `SELECT
         SUM(status = 'new') AS new_enquiries,
         SUM(status = 'in_progress') AS in_progress,
         SUM(created_at > UTC_TIMESTAMP() - INTERVAL 30 DAY AND status <> 'spam') AS last_30_days,
         SUM(spam_suspected = 1 AND status = 'new') AS flagged,
         SUM(follow_up_at IS NOT NULL AND follow_up_at <= UTC_DATE() AND status NOT IN ('converted','closed','spam')) AS follow_up_due
       FROM enquiries WHERE 1 = 1${scope}`,
      scopeParams
    );
    for (const [k, v] of Object.entries(e)) stats[k] = Number(v ?? 0);
  }
  if (p.has("content.view")) {
    const [c] = await query<Record<string, number>>(
      `SELECT
         (SELECT COUNT(*) FROM courses WHERE status = 'published' OR (status = 'scheduled' AND publish_at <= UTC_TIMESTAMP())) AS live_courses,
         (SELECT COUNT(*) FROM courses WHERE status = 'draft') AS draft_courses,
         (SELECT COUNT(*) FROM articles WHERE status = 'published' OR (status = 'scheduled' AND publish_at <= UTC_TIMESTAMP())) AS live_articles,
         (SELECT COUNT(*) FROM courses WHERE status = 'in_review') + (SELECT COUNT(*) FROM articles WHERE status = 'in_review')
           + (SELECT COUNT(*) FROM pages WHERE status = 'in_review') + (SELECT COUNT(*) FROM content_revisions WHERE status = 'pending') AS awaiting_review,
         (SELECT COUNT(*) FROM courses WHERE next_review_date IS NOT NULL AND next_review_date <= UTC_DATE() AND status IN ('published','scheduled')) AS review_due`
    );
    for (const [k, v] of Object.entries(c)) stats[k] = Number(v ?? 0);
  }
  if (p.has("privacy.manage")) {
    const [d] = await query<Record<string, number>>(
      `SELECT SUM(status IN ('received','verifying','in_progress')) AS open_privacy,
              SUM(status IN ('received','verifying','in_progress') AND due_at < UTC_TIMESTAMP()) AS overdue_privacy
         FROM data_requests`
    );
    for (const [k, v] of Object.entries(d)) stats[k] = Number(v ?? 0);
  }
  if (p.has("audit.view")) {
    const [s] = await query<{ n: number }>(
      "SELECT COUNT(*) AS n FROM security_events WHERE severity IN ('warning','critical') AND created_at > UTC_TIMESTAMP() - INTERVAL 1 DAY"
    );
    stats.security_warnings_24h = Number(s.n);
  }
  return stats;
}

export interface EnquiryTrends {
  /** One entry per UTC day for the last 30 days, oldest first (days with no enquiries are 0). */
  daily: { date: string; n: number }[];
  byType: { key: string; n: number }[];
  byStatus: { key: string; n: number }[];
  total: number;
}

/**
 * Enquiry counts for the dashboard charts: real rows only, last 30 days, spam excluded.
 * Scoped to the administrator's assigned enquiries unless they can view all.
 */
export async function getEnquiryTrends(session: AdminSession): Promise<EnquiryTrends | null> {
  const p = session.permissions;
  if (!p.has("enquiries.view_all") && !p.has("enquiries.view_assigned")) return null;
  const all = p.has("enquiries.view_all");
  const where = `created_at >= UTC_DATE() - INTERVAL 29 DAY AND status <> 'spam'${all ? "" : " AND assigned_to = ?"}`;
  const params = all ? [] : [session.user.id];

  const [days, types, statuses] = await Promise.all([
    query<{ d: string; n: number }>(`SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS d, COUNT(*) AS n FROM enquiries WHERE ${where} GROUP BY d`, params),
    query<{ k: string; n: number }>(`SELECT enquiry_type AS k, COUNT(*) AS n FROM enquiries WHERE ${where} GROUP BY k ORDER BY n DESC`, params),
    query<{ k: string; n: number }>(`SELECT status AS k, COUNT(*) AS n FROM enquiries WHERE ${where} GROUP BY k ORDER BY n DESC`, params),
  ]);

  const counts = new Map(days.map((r) => [r.d, Number(r.n)]));
  const today = new Date();
  const daily: EnquiryTrends["daily"] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
    const key = d.toISOString().slice(0, 10);
    daily.push({ date: key, n: counts.get(key) ?? 0 });
  }
  return {
    daily,
    byType: types.map((r) => ({ key: r.k, n: Number(r.n) })),
    byStatus: statuses.map((r) => ({ key: r.k, n: Number(r.n) })),
    total: daily.reduce((s, r) => s + r.n, 0),
  };
}

export async function getEnquiryReport() {
  const byMonth = await query<{ month: string; enquiry_type: string; n: number }>(
    `SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, enquiry_type, COUNT(*) AS n
       FROM enquiries WHERE created_at > UTC_TIMESTAMP() - INTERVAL 12 MONTH AND status <> 'spam'
      GROUP BY month, enquiry_type ORDER BY month DESC`
  );
  const byStatus = await query<{ status: string; n: number }>("SELECT status, COUNT(*) AS n FROM enquiries GROUP BY status");
  const byCourse = await query<{ title: string; n: number }>(
    `SELECT c.title, COUNT(*) AS n FROM enquiries e JOIN courses c ON c.id = e.course_id
      WHERE e.created_at > UTC_TIMESTAMP() - INTERVAL 12 MONTH AND e.status <> 'spam'
      GROUP BY c.id ORDER BY n DESC ${limitClause(10)}`
  );
  const spam = await query<{ total: number; spam: number }>(
    `SELECT COUNT(*) AS total, SUM(status = 'spam' OR spam_suspected = 1) AS spam
       FROM enquiries WHERE created_at > UTC_TIMESTAMP() - INTERVAL 30 DAY`
  );
  return { byMonth, byStatus, byCourse, spam: spam[0] };
}

export interface ActivityRow {
  id: number;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  summary: string;
  created_at: Date;
  admin_name: string | null;
}

export async function listActivity(f: { q?: string; action?: string; userId?: number; page?: number }, pageSize = 50) {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (f.q) {
    where.push("l.summary LIKE ?");
    params.push(likeContains(f.q));
  }
  if (f.action) {
    where.push("l.action LIKE ?");
    params.push(`${f.action.replace(/[^a-z_.]/g, "")}%`);
  }
  if (f.userId) {
    where.push("l.admin_user_id = ?");
    params.push(f.userId);
  }
  const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const [{ n }] = await query<{ n: number }>(`SELECT COUNT(*) AS n FROM admin_activity_logs l ${w}`, params);
  const total = Number(n);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, f.page ?? 1), pageCount);
  const items = await query<ActivityRow>(
    `SELECT l.id, l.action, l.entity_type, l.entity_id, l.summary, l.created_at, u.name AS admin_name
       FROM admin_activity_logs l LEFT JOIN admin_users u ON u.id = l.admin_user_id ${w}
      ORDER BY l.id DESC ${limitClause(pageSize, (page - 1) * pageSize)}`,
    params
  );
  return { items, total, page, pageCount };
}

export interface SecurityEventRow {
  id: number;
  event_type: string;
  severity: string;
  path: string | null;
  detail: string | null;
  created_at: Date;
  admin_name: string | null;
}

export async function listSecurityEvents(f: { severity?: string; type?: string; page?: number }, pageSize = 50) {
  const where: string[] = [];
  const params: string[] = [];
  if (f.severity && ["info", "warning", "critical"].includes(f.severity)) {
    where.push("e.severity = ?");
    params.push(f.severity);
  }
  if (f.type) {
    where.push("e.event_type = ?");
    params.push(f.type.slice(0, 60));
  }
  const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const [{ n }] = await query<{ n: number }>(`SELECT COUNT(*) AS n FROM security_events e ${w}`, params);
  const total = Number(n);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, f.page ?? 1), pageCount);
  const items = await query<SecurityEventRow>(
    `SELECT e.id, e.event_type, e.severity, e.path, e.detail, e.created_at, u.name AS admin_name
       FROM security_events e LEFT JOIN admin_users u ON u.id = e.admin_user_id ${w}
      ORDER BY e.id DESC ${limitClause(pageSize, (page - 1) * pageSize)}`,
    params
  );
  return { items, total, page, pageCount };
}
