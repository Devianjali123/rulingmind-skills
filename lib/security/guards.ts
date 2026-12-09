import "server-only";
import { ApiError } from "@/lib/api";
import { siteUrl } from "@/lib/env";
import { RATE_LIMITS, limiter } from "@/lib/security/rate-limit";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * CSRF defence for cookie-authenticated and public form endpoints.
 * State-changing requests must come from our own origin:
 *  - `Origin` must match the request host or NEXT_PUBLIC_SITE_URL, and
 *  - `Sec-Fetch-Site`, when the browser sends it, must be same-origin.
 * Combined with SameSite=Strict cookies and JSON-only bodies (which force a
 * CORS preflight for cross-site requests).
 */
export function isSameOrigin(req: Request): boolean {
  if (!MUTATING.has(req.method)) return true;
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") return false;
  const origin = req.headers.get("origin");
  if (!origin) return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  const allowed = new Set<string>();
  const host = req.headers.get("host");
  if (host) allowed.add(host);
  try {
    allowed.add(new URL(siteUrl()).host);
  } catch {
    /* ignore */
  }
  return allowed.has(originHost);
}

export function assertSameOrigin(req: Request) {
  if (!isSameOrigin(req)) {
    throw new ApiError(403, "csrf_rejected", "Request origin could not be verified");
  }
}

export function enforceRateLimit(policy: keyof typeof RATE_LIMITS, key: string) {
  const { limit, windowMs } = RATE_LIMITS[policy];
  const r = limiter.check(`${policy}:${key}`, limit, windowMs);
  if (!r.ok) {
    throw new ApiError(
      429,
      "rate_limited",
      "Too many requests. Please wait a little and try again.",
      undefined,
      { "Retry-After": String(r.retryAfterSeconds) }
    );
  }
}
