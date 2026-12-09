// Shared helpers for the database CLI scripts (Node.js ESM, no build step).
//
// Which database a script touches:
//  - Local development (default): settings from .env.local, then .env.
//    Variables already set in the shell take precedence.
//  - Production / any other server: `--env <file>` uses ONLY that file for the
//    database settings. Nothing falls back to .env.local, and database
//    variables from the shell are ignored, so a missing value is an error
//    instead of silently pointing at the local database.
// Every run prints the target. Changing a non-local database (or anything
// with --env) requires typing the database name, or --confirm=<name>.
import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import mysql from "mysql2/promise";
import { createPrompter, PromptCancelled } from "./_prompt.mjs";

export const ROOT = path.resolve(import.meta.dirname, "..", "..");

/** Every setting that decides which database is used and how. */
export const DB_KEYS = [
  "DATABASE_HOST",
  "DATABASE_PORT",
  "DATABASE_NAME",
  "DATABASE_USER",
  "DATABASE_PASSWORD",
  "DATABASE_SSL",
  "DATABASE_SSL_CA",
  "MIGRATION_DATABASE_USER",
  "MIGRATION_DATABASE_PASSWORD",
];
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

/** A problem the user must fix; printed without a stack trace. */
export class SetupError extends Error {}

/** Value of `--name value` or `--name=value`; null when the option is absent. */
export function cliOption(name, argv = process.argv) {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === `--${name}`) return argv[i + 1] ?? "";
    if (argv[i].startsWith(`--${name}=`)) return argv[i].slice(name.length + 3);
  }
  return null;
}

/**
 * Local development: .env.local then .env, without overriding variables already set. Returns where settings came from.
 * @param {Record<string, string | undefined>} [env]
 * @param {string} [root]
 */
export function loadLocalEnv(env = process.env, root = ROOT) {
  const used = [];
  for (const file of [".env.local", ".env"]) {
    const p = path.join(root, file);
    if (!fs.existsSync(p)) continue;
    const parsed = parseEnv(fs.readFileSync(p, "utf8"));
    for (const [k, v] of Object.entries(parsed)) {
      if (env[k] === undefined) env[k] = v;
    }
    used.push(file);
  }
  return used.length ? `${used.join(" + ")} (local development)` : "shell environment only";
}

/**
 * Explicit settings file (production). Only this file supplies database
 * settings; database variables from anywhere else are removed first.
 * @param {string} file
 * @param {Record<string, string | undefined>} [env]
 */
export function loadExplicitEnv(file, env = process.env) {
  if (!file) throw new SetupError('--env needs a file path, for example: --env "C:\\rulingmind-secrets\\production-db.env"');
  const abs = path.resolve(file);
  const base = path.basename(abs).toLowerCase();
  if (base === ".env.local" || base === ".env") {
    throw new SetupError(`Refusing to use ${base} with --env. Keep production settings in their own file, outside the project folder.`);
  }
  if (!fs.existsSync(abs)) throw new SetupError(`Settings file not found: ${abs}`);
  const parsed = parseEnv(fs.readFileSync(abs, "utf8"));
  for (const k of DB_KEYS) delete env[k];
  for (const [k, v] of Object.entries(parsed)) env[k] = v;
  const missing = ["DATABASE_HOST", "DATABASE_NAME", "DATABASE_USER"].filter((k) => !parsed[k]);
  if (missing.length) {
    throw new SetupError(`${missing.join(", ")} must be set in ${abs}. With --env, .env.local is never used.`);
  }
  if (parsed.DATABASE_SSL !== "true") {
    throw new SetupError(`DATABASE_SSL must be "true" in ${abs}: connections to a production database must be encrypted and verified.`);
  }
  return abs;
}

/**
 * Where a script is about to connect, for display and confirmation.
 * @param {Record<string, string | undefined>} [env]
 * @param {{ migrator?: boolean }} [options]
 */
export function describeTarget(env = process.env, { migrator = false } = {}) {
  return {
    host: env.DATABASE_HOST || "127.0.0.1",
    port: Number(env.DATABASE_PORT || 3306),
    database: env.DATABASE_NAME || "",
    user: (migrator && env.MIGRATION_DATABASE_USER) || env.DATABASE_USER || "",
    tls: env.DATABASE_SSL === "true" ? "verified" : env.DATABASE_SSL === "self-signed" ? "encrypted, not verified" : "off",
  };
}

/** Changes to anything other than a database on this computer must be confirmed. */
export function needsConfirmation(target, explicitFile) {
  return explicitFile || !LOCAL_HOSTS.has(target.host);
}

async function confirmTarget(database) {
  const given = cliOption("confirm");
  if (given !== null) {
    if (given !== database) throw new SetupError(`--confirm=${given} does not match the target database "${database}". Nothing was changed.`);
    return;
  }
  if (!process.stdin.isTTY) {
    throw new SetupError(`This would change the database "${database}". Re-run from a terminal, or add --confirm=${database}.`);
  }
  const prompt = createPrompter();
  try {
    const answer = await prompt.ask(`Type the database name (${database}) to continue, or press Enter to cancel: `);
    if ((answer ?? "").trim() !== database) throw new SetupError("Not confirmed. Nothing was changed.");
  } catch (err) {
    if (err instanceof PromptCancelled) throw new SetupError("Cancelled. Nothing was changed.");
    throw err;
  } finally {
    prompt.close();
  }
}

/**
 * Decide which database to use, print it, and confirm when needed.
 * `readOnly: true` (e.g. migration status) skips the confirmation.
 */
export async function prepareTarget({ migrator = false, readOnly = false } = {}) {
  try {
    const envFile = cliOption("env");
    const explicit = envFile !== null;
    const source = explicit ? `${loadExplicitEnv(envFile)} (only this file)` : loadLocalEnv();
    const target = describeTarget(process.env, { migrator });
    console.log(`Database: ${target.user || "?"}@${target.host}:${target.port}/${target.database || "?"} · TLS ${target.tls}`);
    console.log(`Settings: ${source}`);
    if (!readOnly && needsConfirmation(target, explicit)) await confirmTarget(target.database);
    return target;
  } catch (err) {
    if (err instanceof SetupError) {
      console.error(err.message);
      process.exit(1);
    }
    throw err;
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
 * (MIGRATION_DATABASE_USER/PASSWORD) when configured. See prepareTarget().
 */
export async function connect({ migrator = false, multipleStatements = false, readOnly = false } = {}) {
  const target = await prepareTarget({ migrator, readOnly });
  const user = (migrator && process.env.MIGRATION_DATABASE_USER) || requireEnv("DATABASE_USER");
  const password =
    (migrator && process.env.MIGRATION_DATABASE_PASSWORD) || process.env.DATABASE_PASSWORD || "";
  const ssl = sslOptions();
  let conn;
  try {
    conn = await mysql.createConnection({
      host: process.env.DATABASE_HOST || "127.0.0.1",
      port: Number(process.env.DATABASE_PORT || 3306),
      user,
      password,
      database: requireEnv("DATABASE_NAME"),
      timezone: "Z",
      multipleStatements,
      ssl,
    });
  } catch (err) {
    console.error(`Could not connect to ${target.host}:${target.port}/${target.database}: ${err.message}${err.code ? ` (${err.code})` : ""}. Nothing was changed.`);
    process.exit(1);
  }
  await conn.query("SET time_zone = '+00:00'");
  return conn;
}

/**
 * DATABASE_SSL: "true" = TLS with certificate verification (production; set
 * DATABASE_SSL_CA for a private CA — the PEM text itself or a file path),
 * "self-signed" = TLS without verification (LOCAL DEVELOPMENT ONLY — MySQL 8's
 * auto-generated certificates), otherwise off. Keep in step with lib/db/ssl.ts.
 */
export function readCaCertificate(value) {
  const v = value.trim();
  if (v.includes("-----BEGIN")) return v.replace(/\\n/g, "\n");
  return fs.readFileSync(v);
}

export function sslOptions() {
  const mode = process.env.DATABASE_SSL;
  if (mode === "true") {
    return { rejectUnauthorized: true, ...(process.env.DATABASE_SSL_CA ? { ca: readCaCertificate(process.env.DATABASE_SSL_CA) } : {}) };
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
