import { ApiError, handle, ok, readJson } from "@/lib/api";
import { logSecurityEvent } from "@/lib/security/audit";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security/guards";
import { clientIp, hashIp, requestPath, userAgent } from "@/lib/security/request";
import { loginSchema } from "@/lib/validation/auth";
import { authenticate } from "@/services/auth";

/** POST /api/admin/auth/login */
export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const ip = clientIp(req.headers);
  try {
    await enforceRateLimit("login", ip);
  } catch (err) {
    await logSecurityEvent("login_rate_limited", "warning", { path: requestPath(req) });
    throw err;
  }
  const { email, password } = await readJson(req, loginSchema, 4096);
  const result = await authenticate(email, password, { ipHash: hashIp(ip), userAgent: userAgent(req.headers), path: requestPath(req) });
  if (!result.ok) {
    // One generic message: never reveal whether the account exists, is locked or deactivated.
    throw new ApiError(401, "invalid_credentials", "Email or password is incorrect, or the account is temporarily locked.");
  }
  return ok({ mfaRequired: result.mfaRequired });
});
