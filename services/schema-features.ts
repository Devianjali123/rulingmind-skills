import "server-only";
import { query } from "@/lib/db";

/**
 * Detects optional schema added by later migrations, so the code can ship
 * before the migration is applied to a database. A positive answer is cached
 * for the life of the process; a negative one is re-checked every 30 seconds,
 * so applying the migration takes effect without a restart.
 */
let ready007 = false;
let checkedAt = 0;
let inflight: Promise<boolean> | null = null;

/** Migration 007 (page hero eyebrow/second button, course display order). */
export async function hasSiteChromeSchema(): Promise<boolean> {
  if (ready007) return true;
  if (Date.now() - checkedAt < 30_000) return false;
  inflight ??= query<{ n: number }>(
    `SELECT COUNT(*) AS n FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND ((TABLE_NAME = 'pages' AND COLUMN_NAME = 'hero_secondary_href') OR (TABLE_NAME = 'courses' AND COLUMN_NAME = 'sort_order'))`
  )
    .then(([r]) => {
      ready007 = Number(r?.n) === 2;
      checkedAt = Date.now();
      return ready007;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

let ready008 = false;
let checked008At = 0;
let inflight008: Promise<boolean> | null = null;

/** Migration 008 (shared rate-limit table). */
export async function hasRateLimitSchema(): Promise<boolean> {
  if (ready008) return true;
  if (Date.now() - checked008At < 30_000) return false;
  inflight008 ??= query<{ n: number }>(
    `SELECT COUNT(*) AS n FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rate_limit_hits'`
  )
    .then(([r]) => {
      ready008 = Number(r?.n) === 1;
      checked008At = Date.now();
      return ready008;
    })
    .finally(() => {
      inflight008 = null;
    });
  return inflight008;
}
