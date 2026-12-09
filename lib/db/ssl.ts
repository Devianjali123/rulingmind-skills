import fs from "node:fs";

/**
 * TLS options for the MySQL connection.
 *
 * DATABASE_SSL_CA may hold either the certificate text itself (best on Vercel,
 * where there is no file to point at; literal "\n" sequences are accepted for
 * hosts that store settings on one line) or a path to a .pem file.
 */
export function readCaCertificate(value: string): string | Buffer {
  const v = value.trim();
  if (v.includes("-----BEGIN")) return v.replace(/\\n/g, "\n");
  return fs.readFileSync(/*turbopackIgnore: true*/ v);
}

export function sslOptions(mode: "verify" | "self-signed" | "off", ca: string, isProduction = process.env.NODE_ENV === "production") {
  if (mode === "verify") return { rejectUnauthorized: true, ...(ca ? { ca: readCaCertificate(ca) } : {}) };
  if (mode === "self-signed") {
    if (isProduction) throw new Error('DATABASE_SSL="self-signed" is not allowed in production');
    return { rejectUnauthorized: false };
  }
  return undefined;
}
