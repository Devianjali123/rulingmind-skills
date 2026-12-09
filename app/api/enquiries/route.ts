import { handle, ok, readJson } from "@/lib/api";
import { logSecurityEvent } from "@/lib/security/audit";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security/guards";
import { clientIp, hashIp, requestPath } from "@/lib/security/request";
import { enquirySchema } from "@/lib/validation/enquiry";
import { createEnquiry } from "@/services/enquiries";

/** POST /api/enquiries — public enquiry forms (learner, corporate, college, general). */
export const POST = handle(async (req) => {
  try {
    assertSameOrigin(req);
  } catch (err) {
    await logSecurityEvent("csrf_rejected", "warning", { path: requestPath(req), detail: req.headers.get("origin") ?? "no origin" });
    throw err;
  }
  const ip = clientIp(req.headers);
  await enforceRateLimit("enquiry", ip);
  const input = await readJson(req, enquirySchema, 32 * 1024);
  const result = await createEnquiry(input, { ipHash: hashIp(ip) });
  return ok(result, result.duplicate ? 200 : 201);
});
