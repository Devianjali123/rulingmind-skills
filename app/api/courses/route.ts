import { handle, ok } from "@/lib/api";
import { enforceRateLimit } from "@/lib/security/guards";
import { clientIp } from "@/lib/security/request";
import { searchCourses } from "@/services/catalogue";

/** GET /api/courses — public catalogue search (same filters as /courses). */
export const GET = handle(async (req) => {
  await enforceRateLimit("publicRead", clientIp(req.headers));
  const sp = new URL(req.url).searchParams;
  const result = await searchCourses({
    q: sp.get("q") ?? undefined,
    category: sp.get("category") ?? undefined,
    level: sp.get("level") ?? undefined,
    format: sp.get("format") ?? undefined,
    availability: sp.get("availability") ?? undefined,
    type: sp.get("type") ?? undefined,
    page: Number(sp.get("page") ?? 1) || 1,
  });
  return ok(result);
});
