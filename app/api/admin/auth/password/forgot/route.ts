import { handle, ok, readJson } from "@/lib/api";
import { assertSameOrigin, enforceRateLimit } from "@/lib/security/guards";
import { clientIp, requestPath } from "@/lib/security/request";
import { forgotPasswordSchema } from "@/lib/validation/auth";
import { requestPasswordReset } from "@/services/auth";

/** POST /api/admin/auth/password/forgot — always returns the same response. */
export const POST = handle(async (req) => {
  assertSameOrigin(req);
  await enforceRateLimit("passwordForgot", clientIp(req.headers));
  const { email } = await readJson(req, forgotPasswordSchema, 2048);
  await requestPasswordReset(email, requestPath(req));
  return ok({ message: "If an active account uses that email, a reset link has been sent." });
});
