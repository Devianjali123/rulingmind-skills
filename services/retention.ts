import "server-only";
import { run } from "@/lib/db";
import { logActivity } from "@/lib/security/audit";
import { pruneRateLimits } from "@/services/rate-limits";
import { getNumberSetting } from "@/services/settings";

/**
 * Data-retention job (run daily via /api/cron/retention — Vercel Cron — or manually by a
 * Super Admin). Retention periods are configurable site settings and must be
 * confirmed by the business and legal reviewer.
 */
export interface RetentionResult {
  spamDeleted: number;
  enquiriesAnonymised: number;
  dataRequestsAnonymised: number;
  sessionsDeleted: number;
  resetTokensDeleted: number;
  activityLogsDeleted: number;
  securityEventsDeleted: number;
  /** Old shared rate-limit counts (migration 008); 0 when that table does not exist. */
  rateLimitRowsDeleted: number;
}

export async function runRetention(actorId: number | null): Promise<RetentionResult> {
  const enquiryMonths = await getNumberSetting("retention.enquiry_months", 24);
  const spamDays = await getNumberSetting("retention.spam_days", 30);
  const logMonths = Math.max(12, await getNumberSetting("retention.security_log_months", 13));
  const requestMonths = await getNumberSetting("retention.data_request_months", 36);

  const spam = await run(`DELETE FROM enquiries WHERE status = 'spam' AND created_at < UTC_TIMESTAMP() - INTERVAL ${Math.trunc(spamDays)} DAY`);

  // Enquiries past the retention period (measured from closure, or from the last update if never closed,
  // so stale open enquiries are not kept indefinitely): delete notes, then anonymise.
  await run(
    `DELETE n FROM enquiry_notes n JOIN enquiries e ON e.id = n.enquiry_id
      WHERE e.anonymised_at IS NULL
        AND COALESCE(e.closed_at, e.updated_at) < UTC_TIMESTAMP() - INTERVAL ${Math.trunc(enquiryMonths)} MONTH`
  );
  const anon = await run(
    `UPDATE enquiries SET name = NULL, email = NULL, phone = NULL, organisation = NULL, message = NULL, details = NULL,
            ip_hash = NULL, anonymised_at = UTC_TIMESTAMP()
      WHERE anonymised_at IS NULL
        AND COALESCE(closed_at, updated_at) < UTC_TIMESTAMP() - INTERVAL ${Math.trunc(enquiryMonths)} MONTH`
  );
  await run(
    `UPDATE consent_records cr JOIN enquiries e ON e.id = cr.enquiry_id
        SET cr.email = NULL, cr.ip_hash = NULL WHERE e.anonymised_at IS NOT NULL AND cr.email IS NOT NULL`
  );

  const requests = await run(
    `UPDATE data_requests SET name = NULL, email = NULL, details = NULL, ip_hash = NULL, anonymised_at = UTC_TIMESTAMP()
      WHERE anonymised_at IS NULL AND status IN ('completed','rejected')
        AND completed_at < UTC_TIMESTAMP() - INTERVAL ${Math.trunc(requestMonths)} MONTH`
  );

  const sessions = await run("DELETE FROM sessions WHERE expires_at < UTC_TIMESTAMP() - INTERVAL 7 DAY OR revoked_at < UTC_TIMESTAMP() - INTERVAL 7 DAY");
  const tokens = await run("DELETE FROM password_reset_tokens WHERE expires_at < UTC_TIMESTAMP() - INTERVAL 7 DAY");
  const activity = await run(`DELETE FROM admin_activity_logs WHERE created_at < UTC_TIMESTAMP() - INTERVAL ${Math.trunc(logMonths)} MONTH`);
  const rateLimitRows = await pruneRateLimits();
  const security = await run(`DELETE FROM security_events WHERE created_at < UTC_TIMESTAMP() - INTERVAL ${Math.trunc(logMonths)} MONTH`);

  const result: RetentionResult = {
    spamDeleted: spam.affectedRows,
    enquiriesAnonymised: anon.affectedRows,
    dataRequestsAnonymised: requests.affectedRows,
    sessionsDeleted: sessions.affectedRows,
    resetTokensDeleted: tokens.affectedRows,
    activityLogsDeleted: activity.affectedRows,
    securityEventsDeleted: security.affectedRows,
    rateLimitRowsDeleted: rateLimitRows,
  };
  await logActivity(actorId, "maintenance.retention", "Ran the data-retention job", { entityType: "maintenance", metadata: { ...result } });
  return result;
}
