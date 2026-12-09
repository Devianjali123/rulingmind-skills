import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { query, queryOne, run } from "@/lib/db";
import { RATE_LIMITS, limiter } from "@/lib/security/rate-limit";
import { enforceRateLimit } from "@/lib/security/guards";
import { GET as mediaRoute } from "@/app/media/[file]/route";
import { checkRateLimit, pruneRateLimits } from "@/services/rate-limits";
import { deleteMedia, saveUpload } from "@/services/media";
import { runRetention } from "@/services/retention";
import { hasRateLimitSchema } from "@/services/schema-features";
import { closeDb, makeAdmin, resetTestData } from "./helpers";

// Requires migration 008 on the TEST database (never the development database).

// Smallest valid PNG (1×1).
const PNG = Uint8Array.from(
  Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64")
);

let uploads: string;
const savedEnv = { ...process.env };

beforeAll(async () => {
  uploads = fs.mkdtempSync(path.join(os.tmpdir(), "rm-uploads-"));
  process.env.UPLOAD_DIR = uploads;
  delete process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.VERCEL;
  await resetTestData();
});
beforeEach(async () => {
  await run("DELETE FROM rate_limit_hits");
});
afterAll(async () => {
  await resetTestData();
  process.env = { ...savedEnv };
  fs.rmSync(uploads, { recursive: true, force: true });
  await closeDb();
});

describe("shared rate limits (migration 008)", () => {
  it("detects the table", async () => {
    expect(await hasRateLimitSchema()).toBe(true);
  });

  it("allows up to the limit, then blocks, counting in MySQL", async () => {
    const { limit } = RATE_LIMITS.enquiry;
    for (let i = 0; i < limit; i++) expect((await checkRateLimit("enquiry", "198.51.100.7")).ok).toBe(true);
    const blocked = await checkRateLimit("enquiry", "198.51.100.7");
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    const [row] = await query<{ hits: number }>("SELECT hits FROM rate_limit_hits WHERE bucket = 'enquiry'");
    expect(Number(row.hits)).toBe(limit + 1);
  });

  it("is shared: clearing this process's memory does not reset the count", async () => {
    const { limit } = RATE_LIMITS.login;
    for (let i = 0; i < limit; i++) await checkRateLimit("login", "198.51.100.8");
    limiter.reset("login:198.51.100.8"); // what a fresh server copy would have
    expect((await checkRateLimit("login", "198.51.100.8")).ok).toBe(false);
  });

  it("keeps different keys and policies apart", async () => {
    const { limit } = RATE_LIMITS.mfa;
    for (let i = 0; i <= limit; i++) await checkRateLimit("mfa", "user-1");
    expect((await checkRateLimit("mfa", "user-2")).ok).toBe(true);
    expect((await checkRateLimit("passwordReset", "user-1")).ok).toBe(true);
  });

  it("stores only a keyed hash, never the raw IP address", async () => {
    await checkRateLimit("privacyRequest", "198.51.100.9");
    const rows = await query<{ key_hash: string }>("SELECT key_hash FROM rate_limit_hits");
    expect(rows).toHaveLength(1);
    expect(rows[0].key_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(rows[0].key_hash).not.toContain("198.51.100.9");
  });

  it("returns 429 with Retry-After through the API guard", async () => {
    const { limit } = RATE_LIMITS.passwordForgot;
    for (let i = 0; i < limit; i++) await enforceRateLimit("passwordForgot", "198.51.100.10");
    const err = await enforceRateLimit("passwordForgot", "198.51.100.10").catch((e) => e);
    expect(err.status).toBe(429);
    expect(Number(err.headers["Retry-After"])).toBeGreaterThan(0);
  });

  it("leaves high-volume policies in memory (no database rows)", async () => {
    await checkRateLimit("publicRead", "198.51.100.11");
    await checkRateLimit("adminMutation", "1");
    expect((await query("SELECT * FROM rate_limit_hits")).length).toBe(0);
  });

  it("prunes counts older than two days, keeps recent ones, and reports it in the retention job", async () => {
    await run(
      `INSERT INTO rate_limit_hits (bucket, key_hash, window_start, hits) VALUES
        ('login', REPEAT('a', 64), UTC_TIMESTAMP() - INTERVAL 3 DAY, 4),
        ('login', REPEAT('b', 64), UTC_TIMESTAMP() - INTERVAL 1 HOUR, 2)`
    );
    expect(await pruneRateLimits()).toBe(1);
    expect((await query("SELECT * FROM rate_limit_hits")).length).toBe(1);
    await run("INSERT INTO rate_limit_hits (bucket, key_hash, window_start, hits) VALUES ('login', REPEAT('c', 64), UTC_TIMESTAMP() - INTERVAL 5 DAY, 1)");
    const result = await runRetention(null);
    expect(result.rateLimitRowsDeleted).toBe(1);
  });
});

describe("image uploads in local development (no Blob token)", () => {
  it("saves to disk, serves through /media, and deletes file and record", async () => {
    const admin = await makeAdmin("super_admin", "Media Tester");
    const file = new File([PNG], "pixel.png", { type: "image/png" });
    const { id, fileName } = await saveUpload(file, { altText: "Test pixel", usageRights: null }, admin);

    expect(fs.existsSync(path.join(uploads, fileName))).toBe(true);
    const row = await queryOne<{ mime_type: string; width: number }>("SELECT mime_type, width FROM media_assets WHERE id = ?", [id]);
    expect(row).toMatchObject({ mime_type: "image/png", width: 1 });

    const res = await mediaRoute(new Request(`http://localhost/media/${fileName}`), { params: Promise.resolve({ file: fileName }) });
    expect(res.status).toBe(200);
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(PNG);

    await deleteMedia(id, admin);
    expect(fs.existsSync(path.join(uploads, fileName))).toBe(false);
    expect(await queryOne("SELECT id FROM media_assets WHERE id = ?", [id])).toBeNull();
  });

  it("rejects images over the new 4 MB limit before storing anything", async () => {
    const admin = await makeAdmin("super_admin", "Media Limit Tester");
    const big = new File([new Uint8Array(4 * 1024 * 1024 + 1)], "big.png", { type: "image/png" });
    await expect(saveUpload(big, { altText: "Too big", usageRights: null }, admin)).rejects.toThrow(/4 MB or smaller/);
    expect(fs.readdirSync(uploads)).toHaveLength(0);
  });
});
