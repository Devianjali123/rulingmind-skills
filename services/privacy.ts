import "server-only";
import { badRequest, notFound } from "@/lib/api";
import { limitClause, query, queryOne, run, withTransaction } from "@/lib/db";
import { makeReference } from "@/lib/auth/crypto";
import type { AdminSession } from "@/lib/auth/session";
import { logActivity } from "@/lib/security/audit";
import { hashEmail } from "@/lib/security/request";
import type { DataRequestInput } from "@/lib/validation/enquiry";
import { DATA_REQUEST_STATUSES, DATA_REQUEST_TYPES } from "@/lib/validation/options";
import { getNumberSetting } from "@/services/settings";

/**
 * Data-principal requests (DPDP Act ss. 11–14): access, correction, erasure,
 * consent withdrawal, grievance and nomination. Staff verify identity before
 * releasing or erasing data. Marketing-consent withdrawal is applied
 * immediately because withdrawing must be as easy as giving consent and the
 * action cannot harm the data principal.
 */
export async function createDataRequest(input: DataRequestInput, ctx: { ipHash: string | null }) {
  const existing = await queryOne<{ reference: string }>("SELECT reference FROM data_requests WHERE submission_key = ?", [input.submissionKey]);
  if (existing) return { reference: existing.reference, duplicate: true };

  const reference = makeReference("DPR");
  const emailHash = hashEmail(input.email);
  const dueDays = await getNumberSetting("privacy.request_due_days", 30);
  const honeypot = Boolean(input.website && input.website.trim());

  await withTransaction(async (conn) => {
    const res = await run(
      `INSERT INTO data_requests (reference, request_type, status, name, email, email_hash, details, submission_key, ip_hash, due_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP() + INTERVAL ${Math.trunc(dueDays)} DAY)`,
      [reference, input.requestType, honeypot ? "rejected" : "received", input.name, input.email, emailHash, input.details ?? null, input.submissionKey, ctx.ipHash],
      conn
    );
    if (input.requestType === "withdraw_consent" && !honeypot) {
      const r = await run(
        `UPDATE consent_records SET withdrawn_at = UTC_TIMESTAMP(), withdrawal_method = 'web_request'
          WHERE email_hash = ? AND purpose = 'marketing' AND withdrawn_at IS NULL`,
        [emailHash],
        conn
      );
      await run(
        `UPDATE data_requests SET status = 'completed', completed_at = UTC_TIMESTAMP(),
                resolution_note = ? WHERE id = ?`,
        [`Marketing consent withdrawn automatically (${r.affectedRows} record(s)).`, res.insertId],
        conn
      );
    }
  });
  return { reference, duplicate: false };
}

export interface DataRequestListItem {
  id: number;
  reference: string;
  request_type: keyof typeof DATA_REQUEST_TYPES;
  status: keyof typeof DATA_REQUEST_STATUSES;
  name: string | null;
  email: string | null;
  due_at: Date | null;
  created_at: Date;
  assigned_name: string | null;
  is_overdue: number;
}

export async function listDataRequests(f: { status?: string; type?: string; page?: number }, pageSize = 25) {
  const where: string[] = [];
  const params: string[] = [];
  if (f.status && f.status in DATA_REQUEST_STATUSES) {
    where.push("d.status = ?");
    params.push(f.status);
  }
  if (f.type && f.type in DATA_REQUEST_TYPES) {
    where.push("d.request_type = ?");
    params.push(f.type);
  }
  const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const [{ n }] = await query<{ n: number }>(`SELECT COUNT(*) AS n FROM data_requests d ${w}`, params);
  const total = Number(n);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, f.page ?? 1), pageCount);
  const items = await query<DataRequestListItem>(
    `SELECT d.id, d.reference, d.request_type, d.status, d.name, d.email, d.due_at, d.created_at, u.name AS assigned_name,
            (d.due_at IS NOT NULL AND d.due_at < UTC_TIMESTAMP()) AS is_overdue
       FROM data_requests d LEFT JOIN admin_users u ON u.id = d.assigned_to ${w}
      ORDER BY (d.status IN ('completed','rejected')) ASC, d.due_at ASC ${limitClause(pageSize, (page - 1) * pageSize)}`,
    params
  );
  return { items, total, page, pageCount };
}

export async function getDataRequest(id: number) {
  const d = await queryOne<Record<string, unknown>>(
    "SELECT d.*, u.name AS assigned_name FROM data_requests d LEFT JOIN admin_users u ON u.id = d.assigned_to WHERE d.id = ?",
    [id]
  );
  if (!d) return null;
  const summary = await queryOne<{ enquiries: number; consents: number; marketing_active: number }>(
    `SELECT (SELECT COUNT(*) FROM enquiries WHERE email = ?) AS enquiries,
            (SELECT COUNT(*) FROM consent_records WHERE email_hash = ?) AS consents,
            (SELECT COUNT(*) FROM consent_records WHERE email_hash = ? AND purpose = 'marketing' AND withdrawn_at IS NULL) AS marketing_active`,
    [d.email as string, d.email_hash as string, d.email_hash as string]
  );
  return { request: d, summary };
}

export async function updateDataRequest(
  id: number,
  input: { status?: string; assignedTo?: number | null; resolutionNote?: string },
  session: AdminSession
) {
  const found = await getDataRequest(id);
  if (!found) throw notFound();
  const sets: string[] = [];
  const params: (string | number | null)[] = [];
  if (input.status) {
    sets.push("status = ?", ["completed", "rejected"].includes(input.status) ? "completed_at = UTC_TIMESTAMP()" : "completed_at = NULL");
    params.push(input.status);
  }
  if (input.assignedTo !== undefined) {
    sets.push("assigned_to = ?");
    params.push(input.assignedTo);
  }
  if (input.resolutionNote !== undefined) {
    sets.push("resolution_note = ?");
    params.push(input.resolutionNote || null);
  }
  if (!sets.length) return;
  await run(`UPDATE data_requests SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
  await logActivity(session.user.id, "privacy_request.update", `Updated privacy request ${found.request.reference}`, {
    entityType: "data_request", entityId: id, metadata: { status: input.status, assignedTo: input.assignedTo },
  });
}

/** All personal data held for an email (for an access request, after identity verification). */
export async function exportPersonalData(id: number, session: AdminSession) {
  const found = await getDataRequest(id);
  if (!found) throw notFound();
  const email = found.request.email as string | null;
  if (!email) throw badRequest("This request has been anonymised");
  const enquiries = await query(
    `SELECT reference, enquiry_type, status, name, email, phone, organisation, message, details, created_at
       FROM enquiries WHERE email = ? ORDER BY created_at`,
    [email]
  );
  const consents = await query(
    `SELECT purpose, granted, notice_version, method, created_at, withdrawn_at FROM consent_records WHERE email_hash = ? ORDER BY created_at`,
    [hashEmail(email)]
  );
  const requests = await query(
    "SELECT reference, request_type, status, created_at, completed_at FROM data_requests WHERE email_hash = ? ORDER BY created_at",
    [hashEmail(email)]
  );
  await logActivity(session.user.id, "privacy_request.export", `Exported personal data for request ${found.request.reference}`, {
    entityType: "data_request", entityId: id,
  });
  return { generatedAt: new Date().toISOString(), dataPrincipal: email, enquiries, consents, privacyRequests: requests };
}

export async function withdrawMarketingConsent(id: number, session: AdminSession) {
  const found = await getDataRequest(id);
  if (!found) throw notFound();
  const res = await run(
    `UPDATE consent_records SET withdrawn_at = UTC_TIMESTAMP(), withdrawal_method = 'staff_action'
      WHERE email_hash = ? AND purpose = 'marketing' AND withdrawn_at IS NULL`,
    [found.request.email_hash as string]
  );
  await logActivity(session.user.id, "privacy_request.withdraw", `Withdrew marketing consent (${res.affectedRows} record(s)) for request ${found.request.reference}`, {
    entityType: "data_request", entityId: id,
  });
  return res.affectedRows;
}

/**
 * Erasure: anonymise enquiries, delete their internal notes and clear the
 * email from consent records (the keyed email hash is kept as evidence that
 * consent existed and was handled). Irreversible.
 */
export async function erasePersonalData(id: number, session: AdminSession) {
  const found = await getDataRequest(id);
  if (!found) throw notFound();
  const email = found.request.email as string | null;
  if (!email) throw badRequest("This request has already been anonymised");
  const result = await withTransaction(async (conn) => {
    const ids = await query<{ id: number }>("SELECT id FROM enquiries WHERE email = ?", [email], conn);
    for (const { id: eid } of ids) await run("DELETE FROM enquiry_notes WHERE enquiry_id = ?", [eid], conn);
    const e = await run(
      `UPDATE enquiries SET name = NULL, email = NULL, phone = NULL, organisation = NULL, message = NULL, details = NULL,
              ip_hash = NULL, anonymised_at = UTC_TIMESTAMP() WHERE email = ?`,
      [email],
      conn
    );
    const c = await run(
      `UPDATE consent_records SET email = NULL, ip_hash = NULL,
              withdrawn_at = COALESCE(withdrawn_at, UTC_TIMESTAMP()), withdrawal_method = COALESCE(withdrawal_method, 'erasure')
        WHERE email_hash = ?`,
      [found.request.email_hash as string],
      conn
    );
    await logActivity(session.user.id, "privacy_request.erase", `Erased personal data for request ${found.request.reference}`, {
      entityType: "data_request", entityId: id, metadata: { enquiries: e.affectedRows, consents: c.affectedRows }, conn,
    });
    return { enquiries: e.affectedRows, consents: c.affectedRows };
  });
  return result;
}
