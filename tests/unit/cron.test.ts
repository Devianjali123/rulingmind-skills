import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ runRetention: vi.fn(), logSecurityEvent: vi.fn() }));
vi.mock("@/services/retention", () => ({ runRetention: mocks.runRetention }));
vi.mock("@/lib/security/audit", () => ({ logSecurityEvent: mocks.logSecurityEvent }));

import { GET, POST } from "@/app/api/cron/retention/route";

const SECRET = "test-cron-secret-0123456789";
const call = (handler: typeof GET, auth?: string) =>
  handler(new Request("http://localhost/api/cron/retention", { method: handler === GET ? "GET" : "POST", headers: auth ? { authorization: auth } : {} }), undefined);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.runRetention.mockResolvedValue({ spamDeleted: 0 });
  process.env.CRON_SECRET = SECRET;
});
afterEach(() => {
  delete process.env.CRON_SECRET;
});

describe("scheduled retention job", () => {
  it("runs on GET with the secret (what Vercel Cron sends)", async () => {
    const res = await call(GET, `Bearer ${SECRET}`);
    expect(res.status).toBe(200);
    expect(mocks.runRetention).toHaveBeenCalledWith(null);
  });
  it("still runs on POST with the secret (other schedulers)", async () => {
    expect((await call(POST, `Bearer ${SECRET}`)).status).toBe(200);
    expect(mocks.runRetention).toHaveBeenCalledTimes(1);
  });
  it("refuses a missing or wrong secret and logs the attempt", async () => {
    expect((await call(GET)).status).toBe(401);
    expect((await call(GET, "Bearer wrong")).status).toBe(401);
    expect((await call(POST, `Bearer ${SECRET}x`)).status).toBe(401);
    expect(mocks.runRetention).not.toHaveBeenCalled();
    expect(mocks.logSecurityEvent).toHaveBeenCalledWith("cron_auth_failed", "warning", expect.anything());
  });
  it("does nothing when CRON_SECRET is not configured", async () => {
    delete process.env.CRON_SECRET;
    expect((await call(GET, "Bearer anything")).status).toBe(503);
    expect(mocks.runRetention).not.toHaveBeenCalled();
  });
});
