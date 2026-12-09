import { ApiError, handle, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { enforceRateLimit } from "@/lib/security/guards";
import { clientIp, hashIp, requestPath, userAgent } from "@/lib/security/request";
import { mfaCodeSchema } from "@/lib/validation/auth";
import { verifyMfaLogin } from "@/services/auth";

/** POST /api/admin/auth/mfa — second login step for accounts with MFA. */
export const POST = handle(async (req) => {
  const session = await requireAdminApi(req, undefined, { allowMfaPending: true });
  if (!session.mfaPending) return ok({ verified: true });
  await enforceRateLimit("mfa", String(session.user.id));
  const { code } = await readJson(req, mfaCodeSchema, 1024);
  const ip = clientIp(req.headers);
  const verified = await verifyMfaLogin(session, code, { ipHash: hashIp(ip), userAgent: userAgent(req.headers), path: requestPath(req) });
  if (!verified) throw new ApiError(401, "invalid_code", "That code is not valid. Try the latest code from your app.", { code: "Invalid code" });
  return ok({ verified: true });
});
