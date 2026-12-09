import { ApiError, handle, ok, readJson } from "@/lib/api";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security/guards";
import { clientIp, requestPath } from "@/lib/security/request";
import { resetPasswordSchema } from "@/lib/validation/auth";
import { resetPasswordWithToken } from "@/services/auth";

/** POST /api/admin/auth/password/reset — set a password from a one-time link. */
export const POST = handle(async (req) => {
  assertSameOrigin(req);
  await enforceRateLimit("passwordReset", clientIp(req.headers));
  const { token, password } = await readJson(req, resetPasswordSchema, 4096);
  const done = await resetPasswordWithToken(token, password, requestPath(req));
  if (!done) throw new ApiError(400, "invalid_token", "This link is invalid or has expired. Ask for a new one.");
  return ok({ reset: true });
});
