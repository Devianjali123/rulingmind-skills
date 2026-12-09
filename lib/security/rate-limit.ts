/**
 * In-memory sliding-window rate limiter.
 *
 * State is per server process. Sign-in, MFA, password-reset and form limits
 * are shared across all running copies through MySQL once migration 008 is
 * applied (services/rate-limits.ts); this limiter is the fallback before then,
 * and the store for high-volume policies (public reads, admin edits).
 */
export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class SlidingWindowLimiter {
  private hits = new Map<string, number[]>();
  private lastSweep = 0;

  constructor(private now: () => number = Date.now) {}

  check(key: string, limit: number, windowMs: number): RateLimitResult {
    const t = this.now();
    this.sweep(t, windowMs);
    const recent = (this.hits.get(key) ?? []).filter((ts) => t - ts < windowMs);
    if (recent.length >= limit) {
      this.hits.set(key, recent);
      const retry = Math.ceil((windowMs - (t - recent[0])) / 1000);
      return { ok: false, remaining: 0, retryAfterSeconds: Math.max(1, retry) };
    }
    recent.push(t);
    this.hits.set(key, recent);
    return { ok: true, remaining: limit - recent.length, retryAfterSeconds: 0 };
  }

  reset(key: string) {
    this.hits.delete(key);
  }

  private sweep(t: number, windowMs: number) {
    if (t - this.lastSweep < 60_000 && this.hits.size < 10_000) return;
    this.lastSweep = t;
    for (const [k, v] of this.hits) {
      if (!v.length || t - v[v.length - 1] > Math.max(windowMs, 3_600_000)) this.hits.delete(k);
    }
  }
}

const g = globalThis as unknown as { __rmLimiter?: SlidingWindowLimiter };
export const limiter = (g.__rmLimiter ??= new SlidingWindowLimiter());

/** Named policies so limits are defined in one place. */
export const RATE_LIMITS = {
  enquiry: { limit: 5, windowMs: 10 * 60_000 },
  privacyRequest: { limit: 3, windowMs: 60 * 60_000 },
  login: { limit: 10, windowMs: 15 * 60_000 },
  passwordForgot: { limit: 3, windowMs: 60 * 60_000 },
  passwordReset: { limit: 10, windowMs: 60 * 60_000 },
  mfa: { limit: 10, windowMs: 15 * 60_000 },
  adminMutation: { limit: 120, windowMs: 60_000 },
  publicRead: { limit: 120, windowMs: 60_000 },
} as const;
