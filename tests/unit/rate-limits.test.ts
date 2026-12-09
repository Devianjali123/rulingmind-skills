import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ hasRateLimitSchema: vi.fn(), query: vi.fn(), run: vi.fn() }));
vi.mock("@/services/schema-features", () => ({ hasRateLimitSchema: mocks.hasRateLimitSchema }));
vi.mock("@/lib/db", async (orig) => ({ ...(await orig<typeof import("@/lib/db")>()), query: mocks.query, run: mocks.run }));

import { DatabaseUnavailableError } from "@/lib/db";
import { RATE_LIMITS, limiter } from "@/lib/security/rate-limit";
import { SHARED_POLICIES, checkRateLimit, decide } from "@/services/rate-limits";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("sliding-window decision", () => {
  const W = 60_000;
  it("allows up to the limit within one window, then blocks until the next", () => {
    expect(decide(0, 5, 5, 10_000, 0, W).ok).toBe(true);
    const blocked = decide(0, 6, 5, 10_000, 0, W);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(50);
  });
  it("counts the previous window in proportion to its overlap", () => {
    // Half-way through: previous 8 hits count as 4; 4 + 2 = 6 > 5.
    expect(decide(8, 2, 5, 30_000, 0, W).ok).toBe(false);
    // Three-quarters through: 8 count as 2; 2 + 2 = 4 <= 5.
    expect(decide(8, 2, 5, 45_000, 0, W).ok).toBe(true);
  });
  it("gives a retry time after which the request would be allowed", () => {
    const r = decide(8, 2, 5, 30_000, 0, W);
    const later = decide(8, 2, 5, 30_000 + r.retryAfterSeconds * 1000, 0, W);
    expect(later.ok).toBe(true);
  });
});

describe("shared rate limits", () => {
  it("covers sign-in, MFA, password reset and the public forms", () => {
    expect([...SHARED_POLICIES].sort()).toEqual(["enquiry", "login", "mfa", "passwordForgot", "passwordReset", "privacyRequest"]);
  });

  it("keeps the in-memory limits when migration 008 is not applied (database at 006/007)", async () => {
    mocks.hasRateLimitSchema.mockResolvedValue(false);
    const { limit } = RATE_LIMITS.login;
    for (let i = 0; i < limit; i++) expect((await checkRateLimit("login", "203.0.113.9")).ok).toBe(true);
    expect((await checkRateLimit("login", "203.0.113.9")).ok).toBe(false);
    expect(mocks.run).not.toHaveBeenCalled();
    limiter.reset("login:203.0.113.9");
  });

  it("falls back to memory when the database cannot be reached", async () => {
    mocks.hasRateLimitSchema.mockRejectedValue(new DatabaseUnavailableError());
    expect((await checkRateLimit("enquiry", "203.0.113.10")).ok).toBe(true);
    limiter.reset("enquiry:203.0.113.10");
  });

  it("never touches the database for high-volume policies", async () => {
    expect((await checkRateLimit("publicRead", "203.0.113.11")).ok).toBe(true);
    expect((await checkRateLimit("adminMutation", "7")).ok).toBe(true);
    expect(mocks.hasRateLimitSchema).not.toHaveBeenCalled();
  });

  it("does not hide unexpected database errors", async () => {
    mocks.hasRateLimitSchema.mockResolvedValue(true);
    mocks.run.mockRejectedValue(new Error("boom"));
    await expect(checkRateLimit("login", "203.0.113.12")).rejects.toThrow("boom");
  });
});
