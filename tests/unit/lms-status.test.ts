import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Learner Login reachability check: cached, and stale results are answered at once while re-checking in the background. */
describe("isLearningPlatformReachable", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.resetModules(); // fresh module-level cache per test
    vi.useFakeTimers({ toFake: ["Date"] });
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const load = async () => (await import("@/services/lms-status")).isLearningPlatformReachable;

  it("rejects non-http URLs without a request", async () => {
    const check = await load();
    expect(await check("javascript:alert(1)")).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("treats any answer below 500 as up and a network error as down", async () => {
    const check = await load();
    fetchMock.mockResolvedValueOnce({ status: 302 });
    expect(await check("https://up.example.test")).toBe(true);
    fetchMock.mockRejectedValueOnce(new TypeError("ENOTFOUND"));
    expect(await check("https://down.example.test")).toBe(false);
  });

  it("uses a fresh cached result without another request", async () => {
    const check = await load();
    fetchMock.mockResolvedValue({ status: 200 });
    await check("https://lms.example.test");
    await check("https://lms.example.test");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("answers an expired result immediately and refreshes it in the background", async () => {
    const check = await load();
    fetchMock.mockRejectedValueOnce(new TypeError("ENOTFOUND"));
    expect(await check("https://lms.example.test")).toBe(false);
    vi.setSystemTime(Date.now() + 61_000); // past the 60 s "down" lifetime

    let finish: (v: { status: number }) => void = () => {};
    fetchMock.mockReturnValueOnce(new Promise((r) => (finish = r))); // the platform is slow to answer
    expect(await check("https://lms.example.test")).toBe(false); // stale answer, no waiting
    expect(fetchMock).toHaveBeenCalledTimes(2);

    finish({ status: 200 });
    await vi.waitFor(async () => expect(await check("https://lms.example.test")).toBe(true));
    expect(fetchMock).toHaveBeenCalledTimes(2); // the refreshed result is fresh again
  });

  it("shares one check between concurrent first callers", async () => {
    const check = await load();
    fetchMock.mockResolvedValue({ status: 200 });
    const results = await Promise.all([check("https://lms.example.test"), check("https://lms.example.test")]);
    expect(results).toEqual([true, true]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
