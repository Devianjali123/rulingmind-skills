import "server-only";

/**
 * Checks whether the learning platform (Learner Login URL from Settings)
 * responds, so visitors are not sent to a dead link. The URL is admin-set and
 * validated as http(s).
 *
 * Results are cached per URL. A fresh result is used as is. An expired result is
 * still answered immediately and re-checked in the background (stale-while-revalidate),
 * so a slow DNS answer or an unresponsive host never makes a visitor wait for the
 * 4-second timeout; only the first check for a URL waits for the platform.
 */
const memo = new Map<string, { ok: boolean; at: number }>();
const inflight = new Map<string, Promise<boolean>>();
const OK_TTL = 5 * 60_000;
const DOWN_TTL = 60_000;
const TIMEOUT_MS = 4_000;

async function probe(url: string): Promise<boolean> {
  let ok = false;
  try {
    // Any HTTP answer below 500 (including redirects, 401/403 sign-in walls and 405 for HEAD) means the platform is up.
    const res = await fetch(url, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
    ok = res.status < 500;
  } catch {
    ok = false; // DNS failure, refused connection, TLS error or timeout
  }
  memo.set(url, { ok, at: Date.now() });
  if (memo.size > 20) memo.delete(memo.keys().next().value as string);
  return ok;
}

/** One check per URL at a time; concurrent callers share it. */
function check(url: string): Promise<boolean> {
  let p = inflight.get(url);
  if (!p) {
    p = probe(url).finally(() => inflight.delete(url));
    inflight.set(url, p);
  }
  return p;
}

export async function isLearningPlatformReachable(url: string): Promise<boolean> {
  if (!/^https?:\/\//i.test(url)) return false;
  const hit = memo.get(url);
  if (!hit) return check(url);
  if (Date.now() - hit.at >= (hit.ok ? OK_TTL : DOWN_TTL)) void check(url); // refresh in the background
  return hit.ok;
}
