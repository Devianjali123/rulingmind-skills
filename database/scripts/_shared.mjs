// Shared helpers for the database CLI scripts (Node.js ESM, no build step).
import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import mysql from "mysql2/promise";

export const ROOT = path.resolve(import.meta.dirname, "..", "..");

/** Load .env.local then .env without overriding variables already set. */
export function loadEnv() {
  for (const file of [".env.local", ".env"]) {
    const p = path.join(ROOT, file);
    if (!fs.existsSync(p)) continue;
    const parsed = parseEnv(fs.readFileSync(p, "utf8"));
    for (const [k, v] of Object.entries(parsed)) {
      if (process.env[k] === undefined) process.env[k] = v;
    }
  }
}

export function requireEnv(name) {
  const v = process.env[name];
  if (!v) {
    console.error(`Missing environment variable ${name}. See .env.example and docs/SETUP.md.`);
    process.exit(1);
  }
  return v;
}

/**
 * Open a connection. `migrator: true` uses the DDL-capable migration account
 * (MIGRATION_DATABASE_USER/PASSWORD) when configured.
 */
export async function connect({ migrator = false, multipleStatements = false } = {}) {
  loadEnv();
  const user = (migrator && process.env.MIGRATION_DATABASE_USER) || requireEnv("DATABASE_USER");
  const password =
    (migrator && process.env.MIGRATION_DATABASE_PASSWORD) || process.env.DATABASE_PASSWORD || "";
  const ssl = sslOptions();
  const conn = await mysql.createConnection({
    host: process.env.DATABASE_HOST || "127.0.0.1",
    port: Number(process.env.DATABASE_PORT || 3306),
    user,
    password,
    database: requireEnv("DATABASE_NAME"),
    timezone: "Z",
    multipleStatements,
    ssl,
  });
  await conn.query("SET time_zone = '+00:00'");
  return conn;
}

/**
 * DATABASE_SSL: "true" = TLS with certificate verification (production; set
 * DATABASE_SSL_CA for a private CA), "self-signed" = TLS without verification
 * (LOCAL DEVELOPMENT ONLY — MySQL 8's auto-generated certificates), otherwise off.
 */
export function sslOptions() {
  const mode = process.env.DATABASE_SSL;
  if (mode === "true") {
    return { rejectUnauthorized: true, ...(process.env.DATABASE_SSL_CA ? { ca: fs.readFileSync(process.env.DATABASE_SSL_CA) } : {}) };
  }
  if (mode === "self-signed") {
    if (process.env.NODE_ENV === "production") throw new Error('DATABASE_SSL="self-signed" is not allowed in production');
    return { rejectUnauthorized: false };
  }
  return undefined;
}

// Must stay identical to lib/auth/password.ts
import crypto from "node:crypto";
const SCRYPT = { logN: 17, r: 8, p: 1, keyLen: 64 };
export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password.normalize("NFKC"), salt, SCRYPT.keyLen, {
    N: 2 ** SCRYPT.logN,
    r: SCRYPT.r,
    p: SCRYPT.p,
    maxmem: 256 * 1024 * 1024,
  });
  return `scrypt$${SCRYPT.logN}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export function passwordProblems(password, email) {
  const problems = [];
  if (password.length < 12) problems.push("must be at least 12 characters");
  if (password.length > 128) problems.push("must be at most 128 characters");
  if (email && password.toLowerCase().includes(email.split("@")[0].toLowerCase()))
    problems.push("must not contain your email name");
  if (/^(.)\1+$/.test(password)) problems.push("must not be a single repeated character");
  return problems;
}
