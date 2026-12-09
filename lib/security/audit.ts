import "server-only";
import { headers } from "next/headers";
import type { PoolConnection } from "mysql2/promise";
import { run } from "@/lib/db";
import { clientIp, hashEmail, hashIp } from "@/lib/security/request";

async function currentIpHash(): Promise<string | null> {
  try {
    return hashIp(clientIp(await headers()));
  } catch {
    return null;
  }
}

/** Record an administrator action in admin_activity_logs. */
export async function logActivity(
  actorId: number | null,
  action: string,
  summary: string,
  opts: { entityType?: string; entityId?: string | number; metadata?: Record<string, unknown>; conn?: PoolConnection } = {}
): Promise<void> {
  try {
    await run(
      `INSERT INTO admin_activity_logs (admin_user_id, action, entity_type, entity_id, summary, metadata, ip_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        actorId,
        action.slice(0, 80),
        opts.entityType ?? null,
        opts.entityId != null ? String(opts.entityId) : null,
        summary.slice(0, 500),
        opts.metadata ? JSON.stringify(opts.metadata) : null,
        await currentIpHash(),
      ],
      opts.conn
    );
  } catch (err) {
    if (opts.conn) throw err; // inside a transaction the caller must know
    console.error("[audit] failed to write activity log:", err);
  }
}

export type SecuritySeverity = "info" | "warning" | "critical";

/** Record a security-relevant event (login failures, lockouts, CSRF rejections…). */
export async function logSecurityEvent(
  eventType: string,
  severity: SecuritySeverity,
  opts: { adminUserId?: number | null; email?: string | null; path?: string; detail?: string } = {}
): Promise<void> {
  try {
    await run(
      `INSERT INTO security_events (event_type, severity, admin_user_id, email_hash, ip_hash, path, detail)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        eventType.slice(0, 60),
        severity,
        opts.adminUserId ?? null,
        opts.email ? hashEmail(opts.email) : null,
        await currentIpHash(),
        opts.path?.slice(0, 255) ?? null,
        opts.detail?.slice(0, 500) ?? null,
      ]
    );
  } catch (err) {
    console.error(`[security] ${severity} ${eventType} (not persisted):`, err instanceof Error ? err.message : err);
  }
}
