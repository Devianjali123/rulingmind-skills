import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret, makeReference, sha256Hex } from "@/lib/auth/crypto";
import { hashPassword, needsRehash, verifyPassword } from "@/lib/auth/password";
import { base32Decode, base32Encode, generateTotpSecret, otpauthUri, totp, verifyTotp } from "@/lib/auth/totp";

describe("password hashing", () => {
  it("verifies the right password and rejects others", async () => {
    const h = await hashPassword("a long passphrase here", 14);
    expect(h.startsWith("scrypt$14$8$1$")).toBe(true);
    expect(await verifyPassword("a long passphrase here", h)).toBe(true);
    expect(await verifyPassword("a long passphrase herE", h)).toBe(false);
    expect(await verifyPassword("anything", null)).toBe(false);
    expect(await verifyPassword("anything", "garbage")).toBe(false);
  });
  it("salts every hash and flags weaker parameters for rehash", async () => {
    const [a, b] = await Promise.all([hashPassword("same password!!", 14), hashPassword("same password!!", 14)]);
    expect(a).not.toBe(b);
    expect(needsRehash(a)).toBe(true);
  });
});

describe("TOTP (RFC 6238)", () => {
  const secret = base32Encode(Buffer.from("12345678901234567890"));
  it("matches the RFC test vector", () => {
    expect(secret).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(totp(secret, 59_000)).toBe("287082");
    expect(totp(secret, 1_111_111_109_000)).toBe("081804");
  });
  it("accepts one step of clock drift but not more", () => {
    const t = 1_700_000_000_000;
    expect(verifyTotp(secret, totp(secret, t - 30_000), t)).toBe(true);
    expect(verifyTotp(secret, totp(secret, t - 90_000), t)).toBe(false);
    expect(verifyTotp(secret, "12345", t)).toBe(false);
  });
  it("round-trips base32 and builds an otpauth URI", () => {
    const s = generateTotpSecret();
    expect(base32Encode(base32Decode(s))).toBe(s);
    expect(otpauthUri(s, "a@b.co")).toMatch(/^otpauth:\/\/totp\//);
  });
});

describe("secret encryption", () => {
  it("round-trips and detects tampering", () => {
    const enc = encryptSecret("JBSWY3DPEHPK3PXP");
    expect(enc).not.toContain("JBSWY3DP");
    expect(decryptSecret(enc)).toBe("JBSWY3DPEHPK3PXP");
    const parts = enc.split(".");
    parts[3] = Buffer.from("tampered").toString("base64url");
    expect(() => decryptSecret(parts.join("."))).toThrow();
  });
  it("makes unambiguous references and stable hashes", () => {
    expect(makeReference("ENQ")).toMatch(/^ENQ-[2-9A-HJ-NP-Z]{8}$/);
    expect(sha256Hex("x")).toHaveLength(64);
  });
});

describe("TOTP step matching (replay protection input)", () => {
  it("returns the accepted time-step", async () => {
    const { matchTotpStep } = await import("@/lib/auth/totp");
    const s = base32Encode(Buffer.from("12345678901234567890"));
    const t = 1_700_000_000_000;
    expect(matchTotpStep(s, totp(s, t), t)).toBe(Math.floor(t / 30_000));
    expect(matchTotpStep(s, totp(s, t - 30_000), t)).toBe(Math.floor(t / 30_000) - 1);
    expect(matchTotpStep(s, "000000", t)).toBe(totp(s, t) === "000000" ? Math.floor(t / 30_000) : null);
  });
});
