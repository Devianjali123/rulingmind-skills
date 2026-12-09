import { handle, ok, readJson } from "@/lib/api";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security/guards";
import { clientIp, hashIp } from "@/lib/security/request";
import { dataRequestSchema } from "@/lib/validation/enquiry";
import { createDataRequest } from "@/services/privacy";

/** POST /api/privacy-requests — data-principal rights and grievance requests. */
export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const ip = clientIp(req.headers);
  await enforceRateLimit("privacyRequest", ip);
  const input = await readJson(req, dataRequestSchema, 16 * 1024);
  const result = await createDataRequest(input, { ipHash: hashIp(ip) });
  return ok(result, result.duplicate ? 200 : 201);
});
