import "server-only";
import crypto from "node:crypto";
import { DatabaseUnavailableError, query, run } from "@/lib/db";
import { ipHashSecret } from "@/lib/env";
import { RATE_LIMITS, limiter, type RateLimitResult } from "@/lib/security/rate-limit";
import { hasRateLimitSchema } from "@/services/schema-features";

export type RateLimitPolicy = keyof typeof RATE_LIMITS;

/**
 * Policies counted in MySQL (migration 008), so every running copy of the
 * site shares one count. These protect sign-in, MFA, password reset and the
 * public forms. High-volume policies (public reads, admin edits) stay in
 * memory: a database write per request would cost more than it protects.
 */
export const SHARED_POLICIES: ReadonlySet<RateLimitPolicy> = new Set<RateLimitPolicy>([
  "login",
  "mfa",
  "passwordForgot",
  "passwordReset",
  "enquiry",
  "privacyRequest",
]);

/**
 * Sliding-window estimate from two fixed windows (the previous one weighted by
 * how much of it still overlaps the sliding window). `currentHits` already
 * includes this request, so the request is allowed while the estimate is at
 * most `limit` — the same rule as the in-memory limiter.
 */
export function decide(previousHits: number, currentHits: number, limit: number, now: number, windowStart: number, windowMs: number): RateLimitResult {
  const elapsed = Math.min(Math.max(now - windowStart, 0), windowMs);
  const weight = 1 - elapsed / windowMs;
  const estimate = previousHits * weight + currentHits;
  if (estimate <= limit) return { ok: true, remaining: Math.max(0, Math.floor(limit - estimate)), retryAfterSeconds: 0 };

  let waitMs: number;
  if (currentHits > limit || previousHits === 0) {
    // Only the start of the next window brings the count down.
    waitMs = windowStart + windowMs - now;
  } else {
    // The previous window's share shrinks as time passes.
    const neededElapsed = windowMs * (1 - (limit - currentHits) / previousHits);
    waitMs = windowStart + neededElapsed - now;
  }
  return { ok: false, remaining: 0, retryAfterSeconds: Math.max(1, Math.ceil(waitMs / 1000)) };
}

function keyHash(policy: RateLimitPolicy, key: string): string {
  return crypto.createHmac("sha256", ipHashSecret()).update(`rate:${policy}:${key}`).digest("hex");
}

async function checkShared(policy: RateLimitPolicy, key: string, now = Date.now()): Promise<RateLimitResult> {
  const { limit, windowMs } = RATE_LIMITS[policy];
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const previousStart = windowStart - windowMs;
  const hash = keyHash(policy, key);
  await run(
    `INSERT INTO rate_limit_hits (bucket, key_hash, window_start, hits) VALUES (?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE hits = hits + 1`,
    [policy, hash, new Date(windowStart)]
  );
  const rows = await query<{ window_start: Date; hits: number }>(
    "SELECT window_start, hits FROM rate_limit_hits WHERE bucket = ? AND key_hash = ? AND window_start IN (?, ?)",
    [policy, hash, new Date(windowStart), new Date(previousStart)]
  );
  let current = 0;
  let previous = 0;
  for (const r of rows) {
    const t = new Date(r.window_start).getTime();
    if (t === windowStart) current = Number(r.hits);
    else if (t === previousStart) previous = Number(r.hits);
  }
  return decide(previous, current, limit, now, windowStart, windowMs);
}

/**
 * Count one request against a policy and say whether it may continue.
 * Uses the shared MySQL table when migration 008 is applied; otherwise (or if
 * the database cannot be reached) it falls back to the in-memory limiter, so
 * a database without 008 behaves exactly as before.
 */
export async function checkRateLimit(policy: RateLimitPolicy, key: string): Promise<RateLimitResult> {
  const { limit, windowMs } = RATE_LIMITS[policy];
  if (SHARED_POLICIES.has(policy)) {
    try {
      if (await hasRateLimitSchema()) return await checkShared(policy, key);
    } catch (err) {
      if (!(err instanceof DatabaseUnavailableError)) throw err;
      console.warn(`[rate-limit] database unavailable, using in-memory limit for ${policy}`);
    }
  }
  return limiter.check(`${policy}:${key}`, limit, windowMs);
}

/** Remove counts that can no longer affect any limit (called by the retention job). */
export async function pruneRateLimits(): Promise<number> {
  if (!(await hasRateLimitSchema())) return 0;
  const res = await run("DELETE FROM rate_limit_hits WHERE window_start < UTC_TIMESTAMP() - INTERVAL 2 DAY");
  return res.affectedRows;
}
