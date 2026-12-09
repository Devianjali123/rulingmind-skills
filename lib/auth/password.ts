import crypto from "node:crypto";
import { promisify } from "node:util";

/**
 * Password hashing with scrypt (memory-hard, built into Node — no native deps).
 * Parameters follow OWASP guidance (N=2^17, r=8, p=1).
 * Format: scrypt$logN$r$p$saltB64$hashB64 — must match database/scripts/_shared.mjs.
 */
const scrypt = promisify(crypto.scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: crypto.ScryptOptions
) => Promise<Buffer>;

const DEFAULTS = { logN: 17, r: 8, p: 1, keyLen: 64 };
const MAXMEM = 256 * 1024 * 1024;

export async function hashPassword(password: string, logN = DEFAULTS.logN): Promise<string> {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password.normalize("NFKC"), salt, DEFAULTS.keyLen, {
    N: 2 ** logN,
    r: DEFAULTS.r,
    p: DEFAULTS.p,
    maxmem: MAXMEM,
  });
  return `scrypt$${logN}$${DEFAULTS.r}$${DEFAULTS.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  if (!stored) return false;
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, logN, r, p, saltB64, hashB64] = parts;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(password.normalize("NFKC"), Buffer.from(saltB64, "base64"), expected.length, {
    N: 2 ** Number(logN),
    r: Number(r),
    p: Number(p),
    maxmem: MAXMEM,
  });
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

/** True when the stored hash uses weaker parameters than the current default. */
export function needsRehash(stored: string): boolean {
  const logN = Number(stored.split("$")[1]);
  return !Number.isFinite(logN) || logN < DEFAULTS.logN;
}

/**
 * A pre-computed hash used to equalise timing when an account does not exist,
 * so login responses don't reveal which emails are registered.
 */
let dummyHash: Promise<string> | null = null;
export function dummyPasswordHash(): Promise<string> {
  return (dummyHash ??= hashPassword(crypto.randomBytes(16).toString("hex")));
}
