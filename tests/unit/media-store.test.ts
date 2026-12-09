import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Stand-in for the Vercel Blob SDK: records calls, never touches the network.
const blob = vi.hoisted(() => ({
  files: new Map<string, { data: Buffer; contentType: string }>(),
  put: vi.fn(),
  get: vi.fn(),
  del: vi.fn(),
}));
vi.mock("@vercel/blob", () => ({
  put: blob.put.mockImplementation(async (pathname: string, body: Buffer, opts: { contentType: string }) => {
    blob.files.set(pathname, { data: body, contentType: opts.contentType });
    return { pathname };
  }),
  get: blob.get.mockImplementation(async (pathname: string) => {
    const f = blob.files.get(pathname);
    if (!f) return null;
    return { statusCode: 200, stream: new Blob([new Uint8Array(f.data)]).stream(), headers: new Headers(), blob: { pathname } };
  }),
  del: blob.del.mockImplementation(async (pathname: string) => {
    blob.files.delete(pathname);
  }),
}));

import { ApiError } from "@/lib/api";
import { BLOB_PREFIX, blobStore, diskStore, mediaStore } from "@/lib/storage/media-store";
import { GET as mediaRoute } from "@/app/media/[file]/route";

const NAME = "0123456789abcdef0123456789abcdef.png";
const BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
const saved = { ...process.env };
let tmp: string;

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rm-media-"));
  delete process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.VERCEL;
  process.env.UPLOAD_DIR = tmp;
  blob.files.clear();
  vi.clearAllMocks();
});
afterEach(() => {
  process.env = { ...saved };
  fs.rmSync(tmp, { recursive: true, force: true });
});

const read = async (body: ReadableStream<Uint8Array> | Uint8Array<ArrayBuffer> | null) =>
  body === null ? null : new Uint8Array(await new Response(body).arrayBuffer());

describe("media storage selection", () => {
  it("uses the local disk in development when no Blob token is set", () => {
    expect(mediaStore().kind).toBe("disk");
  });
  it("uses Vercel Blob whenever a token is set", () => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test";
    expect(mediaStore().kind).toBe("blob");
  });
  it("refuses uploads on Vercel without a Blob store instead of using the temporary disk", async () => {
    process.env.VERCEL = "1";
    const store = mediaStore();
    expect(store.kind).toBe("unconfigured");
    const err = await store.save(NAME, BYTES, "image/png").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(503);
    expect(await store.read(NAME)).toBeNull();
    expect(fs.readdirSync(tmp)).toHaveLength(0);
  });
});

describe("disk store", () => {
  it("saves, reads and removes files, and never overwrites", async () => {
    const store = diskStore(tmp);
    await store.save(NAME, BYTES, "image/png");
    expect(fs.existsSync(path.join(tmp, NAME))).toBe(true);
    expect(await read(await store.read(NAME))).toEqual(BYTES);
    await expect(store.save(NAME, BYTES, "image/png")).rejects.toThrow();
    await store.remove(NAME);
    expect(await store.read(NAME)).toBeNull();
    await store.remove(NAME); // removing a missing file is not an error
  });
});

describe("Vercel Blob store", () => {
  it("stores private files under media/ with fixed names and no overwrite", async () => {
    const store = blobStore("vercel_blob_rw_test");
    await store.save(NAME, BYTES, "image/png");
    expect(blob.put).toHaveBeenCalledWith(
      `${BLOB_PREFIX}${NAME}`,
      expect.any(Buffer),
      expect.objectContaining({ access: "private", contentType: "image/png", addRandomSuffix: false, allowOverwrite: false, token: "vercel_blob_rw_test" })
    );
    expect(await read(await store.read(NAME))).toEqual(BYTES);
    expect(blob.get).toHaveBeenCalledWith(`${BLOB_PREFIX}${NAME}`, expect.objectContaining({ access: "private" }));
    await store.remove(NAME);
    expect(blob.del).toHaveBeenCalledWith(`${BLOB_PREFIX}${NAME}`, { token: "vercel_blob_rw_test" });
    expect(await store.read(NAME)).toBeNull();
  });
});

describe("/media/[file] route", () => {
  const call = (file: string) => mediaRoute(new Request(`http://localhost/media/${file}`), { params: Promise.resolve({ file }) });

  it("serves a file from disk with the same security headers as before", async () => {
    fs.writeFileSync(path.join(tmp, NAME), BYTES);
    const res = await call(NAME);
    expect(res.status).toBe(200);
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(BYTES);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("content-security-policy")).toBe("default-src 'none'; sandbox");
  });
  it("serves a file from Blob when a token is set", async () => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test";
    await blobStore("vercel_blob_rw_test").save(NAME, BYTES, "image/png");
    const res = await call(NAME);
    expect(res.status).toBe(200);
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(BYTES);
  });
  it("returns 404 for missing files and unsafe names", async () => {
    expect((await call(NAME)).status).toBe(404);
    expect((await call("../.env.local")).status).toBe(404);
    expect((await call("abc.svg")).status).toBe(404);
  });
});
