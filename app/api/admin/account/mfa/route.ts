import { z } from "zod";
import { handle, ok, readJson } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { enforceRateLimit } from "@/lib/security/guards";
import { beginMfaSetup, confirmMfaSetup, disableMfa } from "@/services/auth";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("begin") }),
  z.object({ action: z.literal("confirm"), code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code") }),
  z.object({ action: z.literal("disable"), password: z.string().min(1).max(256), code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code") }),
]);

/** POST /api/admin/account/mfa — enrol in / disable TOTP multi-factor authentication. */
export const POST = handle(async (req) => {
  const session = await requireAdminApi(req);
  await enforceRateLimit("mfa", `setup:${session.user.id}`);
  const input = await readJson(req, schema, 2048);
  if (input.action === "begin") return ok(await beginMfaSetup(session));
  if (input.action === "confirm") {
    await confirmMfaSetup(session, input.code);
    return ok({ enabled: true });
  }
  await disableMfa(session, input.password, input.code);
  return ok({ enabled: false });
});
