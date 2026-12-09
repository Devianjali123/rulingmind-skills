import "server-only";
import fs from "node:fs";
import mysql, { type Pool, type PoolConnection, type ResultSetHeader } from "mysql2/promise";
import { dbConfig, isDatabaseConfigured } from "@/lib/env";

/**
 * MySQL access layer.
 * - All values go through prepared statements (`execute`) — never string-concatenated.
 * - Identifiers/LIMIT values that cannot be bound are validated integers or
 *   come from fixed allow-lists in the calling code.
 */

export class DatabaseUnavailableError extends Error {
  constructor(message = "Database is not configured or unavailable") {
    super(message);
    this.name = "DatabaseUnavailableError";
  }
}

function sslOptions(mode: "verify" | "self-signed" | "off", caPath: string) {
  if (mode === "verify") return { rejectUnauthorized: true, ...(caPath ? { ca: fs.readFileSync(/*turbopackIgnore: true*/ caPath) } : {}) };
  if (mode === "self-signed") {
    if (process.env.NODE_ENV === "production") throw new Error('DATABASE_SSL="self-signed" is not allowed in production');
    return { rejectUnauthorized: false };
  }
  return undefined;
}

type Param = string | number | boolean | Date | Buffer | null | undefined;

const g = globalThis as unknown as { __rmPool?: Pool };

export function getPool(): Pool {
  if (!isDatabaseConfigured()) throw new DatabaseUnavailableError();
  if (!g.__rmPool) {
    const cfg = dbConfig();
    g.__rmPool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      connectionLimit: 10,
      waitForConnections: true,
      queueLimit: 100,
      connectTimeout: 5000,
      timezone: "Z",
      dateStrings: ["DATE"],
      decimalNumbers: true,
      supportBigNumbers: true,
      multipleStatements: false,
      ssl: sslOptions(cfg.sslMode, cfg.sslCaPath),
    });
    g.__rmPool.on("connection", (conn) => {
      conn.query("SET time_zone = '+00:00'");
    });
  }
  return g.__rmPool;
}

const norm = (params: Param[]) => params.map((p) => (p === undefined ? null : p));

function wrap(err: unknown): never {
  const code = (err as { code?: string })?.code;
  if (code && ["ECONNREFUSED", "ER_ACCESS_DENIED_ERROR", "ER_BAD_DB_ERROR", "ETIMEDOUT", "PROTOCOL_CONNECTION_LOST", "ENOTFOUND"].includes(code)) {
    throw new DatabaseUnavailableError(`Database connection failed (${code})`);
  }
  throw err;
}

type Executor = Pick<Pool, "execute"> | PoolConnection;

export async function query<T = Record<string, unknown>>(sql: string, params: Param[] = [], conn?: Executor): Promise<T[]> {
  try {
    const [rows] = await (conn ?? getPool()).execute(sql, norm(params));
    return rows as T[];
  } catch (err) {
    wrap(err);
  }
}

export async function queryOne<T = Record<string, unknown>>(sql: string, params: Param[] = [], conn?: Executor): Promise<T | null> {
  const rows = await query<T>(sql, params, conn);
  return rows[0] ?? null;
}

export async function run(sql: string, params: Param[] = [], conn?: Executor): Promise<ResultSetHeader> {
  try {
    const [res] = await (conn ?? getPool()).execute(sql, norm(params));
    return res as ResultSetHeader;
  } catch (err) {
    wrap(err);
  }
}

export async function withTransaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  let conn: PoolConnection;
  try {
    conn = await getPool().getConnection();
  } catch (err) {
    wrap(err);
  }
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    conn.release();
  }
}

/** "?, ?, ?" for an IN (...) list. Throws on empty lists. */
export function placeholders(n: number): string {
  if (!Number.isInteger(n) || n < 1) throw new Error("placeholders() needs at least one value");
  return Array.from({ length: n }, () => "?").join(", ");
}

/** Safe LIMIT/OFFSET clause from validated integers (cannot be bound with execute in MySQL 8). */
export function limitClause(limit: number, offset = 0): string {
  const l = Math.trunc(limit);
  const o = Math.trunc(offset);
  if (!Number.isSafeInteger(l) || !Number.isSafeInteger(o) || l < 1 || l > 10_000 || o < 0) {
    throw new Error("Invalid pagination values");
  }
  return `LIMIT ${l} OFFSET ${o}`;
}

/** Escape % and _ for use inside a LIKE pattern bound as a parameter. */
export function likeContains(term: string): string {
  return `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export function isDuplicateKeyError(err: unknown): boolean {
  return (err as { code?: string })?.code === "ER_DUP_ENTRY";
}
