import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "@/lib/csv";
import { NEXT_IMAGE_STYLE_HASH, buildCsp, generateNonce } from "@/lib/security/csp";
import { isSameOrigin } from "@/lib/security/guards";
import { SlidingWindowLimiter } from "@/lib/security/rate-limit";
import { hashEmail, hashIp } from "@/lib/security/request";
import { SAFE_STORED_NAME, detectImageType, imageDimensions } from "@/lib/security/upload";

const req = (method: string, headers: Record<string, string>) => new Request("http://localhost:3000/api/x", { method, headers });

describe("CSRF origin check", () => {
  it("allows same-origin mutations", () => {
    expect(isSameOrigin(req("POST", { origin: "http://localhost:3000", host: "localhost:3000", "sec-fetch-site": "same-origin" }))).toBe(true);
  });
  it("rejects cross-site, missing and malformed origins", () => {
    expect(isSameOrigin(req("POST", { origin: "https://evil.example", host: "localhost:3000" }))).toBe(false);
    expect(isSameOrigin(req("POST", { host: "localhost:3000" }))).toBe(false);
    expect(isSameOrigin(req("POST", { origin: "null", host: "localhost:3000" }))).toBe(false);
    expect(isSameOrigin(req("POST", { origin: "http://localhost:3000", host: "localhost:3000", "sec-fetch-site": "cross-site" }))).toBe(false);
  });
  it("does not restrict safe methods", () => {
    expect(isSameOrigin(req("GET", {}))).toBe(true);
  });
});

describe("rate limiter", () => {
  it("blocks after the limit and recovers after the window", () => {
    let now = 0;
    const l = new SlidingWindowLimiter(() => now);
    for (let i = 0; i < 3; i++) expect(l.check("k", 3, 1000).ok).toBe(true);
    const blocked = l.check("k", 3, 1000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(l.check("other", 3, 1000).ok).toBe(true);
    now = 1001;
    expect(l.check("k", 3, 1000).ok).toBe(true);
  });
});

describe("CSV export", () => {
  it("neutralises spreadsheet formulas", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell("-2")).toBe("'-2");
  });
  it("quotes commas, quotes and newlines and starts with a BOM", () => {
    const csv = toCsv(["a", "b"], [["x,y", 'say "hi"\nok']]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain(`"x,y","say ""hi""\nok"`);
  });
});

describe("CSP", () => {
  it("uses a nonce, forbids framing and plugins, and drops unsafe-eval in production", () => {
    const n = generateNonce();
    const prod = buildCsp(n, false);
    expect(prod).toContain(`'nonce-${n}'`);
    expect(prod).toContain("frame-ancestors 'none'");
    expect(prod).toContain("object-src 'none'");
    expect(prod).not.toContain("unsafe-eval");
    expect(prod).not.toContain("unsafe-inline");
    expect(prod).toContain(`style-src 'self' 'nonce-${n}'`);
    expect(buildCsp(n, true)).toContain("unsafe-eval");
  });
  it("relaxes inline styles only in development (for the Next.js dev tools)", () => {
    const n = generateNonce();
    expect(buildCsp(n, true)).toContain("style-src 'self' 'unsafe-inline'");
    expect(buildCsp(n, false)).not.toMatch(/style-src[^;]*unsafe-inline/);
  });
  it("allows only next/image's `color:transparent` style attribute by hash in production", async () => {
    const { createHash } = await import("node:crypto");
    const hash = createHash("sha256").update("color:transparent").digest("base64");
    expect(NEXT_IMAGE_STYLE_HASH).toBe(`'sha256-${hash}'`);
    const style = buildCsp(generateNonce(), false).split("; ").find((d) => d.startsWith("style-src"))!;
    expect(style.split(" ").filter((t) => t.startsWith("'sha256-"))).toEqual([NEXT_IMAGE_STYLE_HASH]);
  });
  it("generates distinct nonces", () => {
    expect(generateNonce()).not.toBe(generateNonce());
  });
});

describe("data minimisation hashes", () => {
  it("hashes are keyed, stable and not the raw value", () => {
    expect(hashIp("203.0.113.5")).toBe(hashIp("203.0.113.5"));
    expect(hashIp("203.0.113.5")).not.toContain("203");
    expect(hashEmail("a@b.co")).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe("upload detection", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 1, 0, 0, 0, 0, 200]);
  it("detects by magic bytes and reads dimensions", () => {
    expect(detectImageType(png)?.mime).toBe("image/png");
    expect(imageDimensions(png, "image/png")).toEqual({ width: 256, height: 200 });
  });
  it("rejects SVG, HTML and short files whatever their name", () => {
    expect(detectImageType(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))).toBeNull();
    expect(detectImageType(new TextEncoder().encode("<!doctype html><html>"))).toBeNull();
    expect(detectImageType(new Uint8Array([0xff, 0xd8]))).toBeNull();
  });
  it("only serves random stored names", () => {
    expect(SAFE_STORED_NAME.test("0123456789abcdef0123456789abcdef.png")).toBe(true);
    expect(SAFE_STORED_NAME.test("../../etc/passwd")).toBe(false);
    expect(SAFE_STORED_NAME.test("0123456789abcdef0123456789abcdef.svg")).toBe(false);
  });
});
