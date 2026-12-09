import crypto from "node:crypto";

/**
 * RFC 6238 TOTP (SHA-1, 30 s, 6 digits) — compatible with common
 * authenticator apps. Used for optional/mandatory admin MFA.
 */
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/=+$/, "").replace(/\s+/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = B32.indexOf(ch);
    if (idx === -1) throw new Error("Invalid base32 character");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function generateTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

export function totp(secret: string, timeMs = Date.now(), step = 30, digits = 6): string {
  const counter = Math.floor(timeMs / 1000 / step);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac("sha1", base32Decode(secret)).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits;
  return code.toString().padStart(digits, "0");
}

/**
 * Returns the time-step counter the code belongs to (previous/current/next
 * step, to tolerate clock drift), or null. Callers store the accepted step
 * and reject any step that is not newer, so a code cannot be replayed.
 */
export function matchTotpStep(secret: string, code: string, timeMs = Date.now(), window = 1): number | null {
  const clean = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(clean)) return null;
  for (let w = -window; w <= window; w++) {
    const t = timeMs + w * 30_000;
    const candidate = totp(secret, t);
    if (crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(clean))) return Math.floor(t / 30_000);
  }
  return null;
}

export function verifyTotp(secret: string, code: string, timeMs = Date.now(), window = 1): boolean {
  return matchTotpStep(secret, code, timeMs, window) !== null;
}

export function otpauthUri(secret: string, account: string, issuer = "RULINGMIND Skills Admin"): string {
  const label = encodeURIComponent(`${issuer}:${account}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}
