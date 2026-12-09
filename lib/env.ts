import "server-only";

/**
 * Central, server-only access to environment variables.
 * Never import this from a Client Component.
 */
export const isProduction = process.env.NODE_ENV === "production";

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_USER && process.env.DATABASE_NAME);
}

export function dbConfig() {
  return {
    host: process.env.DATABASE_HOST || "127.0.0.1",
    port: Number(process.env.DATABASE_PORT || 3306),
    user: process.env.DATABASE_USER || "",
    password: process.env.DATABASE_PASSWORD || "",
    database: process.env.DATABASE_NAME || "",
    /** "true" (verify certificate), "self-signed" (local dev only) or off. */
    sslMode: (process.env.DATABASE_SSL === "true" ? "verify" : process.env.DATABASE_SSL === "self-signed" ? "self-signed" : "off") as "verify" | "self-signed" | "off",
    sslCaPath: process.env.DATABASE_SSL_CA || "",
  };
}

/** Secret used to key hashes of IPs/emails (data minimisation). */
export function ipHashSecret(): string {
  const s = process.env.IP_HASH_SECRET;
  if (!s) {
    if (isProduction) throw new Error("IP_HASH_SECRET is not set");
    return "dev-only-insecure-ip-hash-secret";
  }
  return s;
}

/** 32-byte key (base64) for AES-256-GCM encryption of MFA secrets. */
export function encryptionKey(): Buffer {
  const raw = process.env.APP_ENCRYPTION_KEY;
  if (!raw) throw new Error("APP_ENCRYPTION_KEY is not set");
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("APP_ENCRYPTION_KEY must be 32 bytes, base64-encoded");
  return key;
}

export function cronSecret(): string | null {
  return process.env.CRON_SECRET || null;
}

/** Which header carries the real client IP. Only trust it behind that proxy. */
export function trustedIpHeader(): string | null {
  return process.env.TRUSTED_IP_HEADER || (isProduction ? null : "x-forwarded-for");
}

export function smtpConfig() {
  const host = process.env.SMTP_HOST;
  if (!host) return null;
  return {
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    password: process.env.SMTP_PASSWORD || "",
    from: process.env.SMTP_FROM || "",
  };
}

export function uploadDir(): string {
  return process.env.UPLOAD_DIR || "storage/uploads";
}
