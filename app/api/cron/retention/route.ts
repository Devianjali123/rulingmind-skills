import crypto from "node:crypto";
import { ApiError, handle, ok } from "@/lib/api";
import { cronSecret } from "@/lib/env";
import { logSecurityEvent } from "@/lib/security/audit";
import { requestPath } from "@/lib/security/request";
import { runRetention } from "@/services/retention";

/**
 * /api/cron/retention — scheduled data-retention job, run daily.
 *
 * - GET: what Vercel Cron sends (schedule in vercel.json). Vercel adds
 *   `Authorization: Bearer <CRON_SECRET>` automatically when the CRON_SECRET
 *   environment variable is set on the project.
 * - POST: for any other scheduler, with the same header.
 *
 * Both require the secret; without it nothing runs.
 */
const runScheduledRetention = handle(async (req) => {
  const secret = cronSecret();
  if (!secret) throw new ApiError(503, "not_configured", "CRON_SECRET is not configured");
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    await logSecurityEvent("cron_auth_failed", "warning", { path: requestPath(req) });
    throw new ApiError(401, "unauthorized", "Invalid credentials");
  }
  return ok(await runRetention(null));
});

export const GET = runScheduledRetention;
export const POST = runScheduledRetention;
