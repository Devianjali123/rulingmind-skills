import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { del, get, put } from "@vercel/blob";
import { ApiError } from "@/lib/api";
import { blobToken, isVercel, uploadDir } from "@/lib/env";

/**
 * Where uploaded images are kept.
 *
 * - "blob": Vercel Blob (private store), used whenever BLOB_READ_WRITE_TOKEN is
 *   set. Files never get a public Blob URL; they are still served only
 *   through /media/<name>, with the same security headers as before.
 * - "disk": a folder on this computer (UPLOAD_DIR, default storage/uploads),
 *   used in local development when no Blob token is set.
 * - "unconfigured": running on Vercel without a Blob token. Vercel's disk is
 *   temporary, so uploads are refused with a clear message instead of being
 *   saved somewhere they would silently disappear from.
 *
 * File names are always server-generated (see SAFE_STORED_NAME).
 */
export interface MediaStore {
  readonly kind: "blob" | "disk" | "unconfigured";
  save(fileName: string, data: Uint8Array, contentType: string): Promise<void>;
  /** The file's bytes, or null when it does not exist. */
  read(fileName: string): Promise<ReadableStream<Uint8Array> | Uint8Array<ArrayBuffer> | null>;
  remove(fileName: string): Promise<void>;
}

export const BLOB_PREFIX = "media/";

export function mediaRoot(): string {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), uploadDir());
}

export function diskStore(root: string): MediaStore {
  return {
    kind: "disk",
    async save(fileName, data) {
      await fs.mkdir(root, { recursive: true });
      await fs.writeFile(path.join(/*turbopackIgnore: true*/ root, fileName), data, { flag: "wx" });
    },
    async read(fileName) {
      try {
        return new Uint8Array(await fs.readFile(path.join(/*turbopackIgnore: true*/ root, fileName)));
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw err;
      }
    },
    async remove(fileName) {
      await fs.unlink(path.join(/*turbopackIgnore: true*/ root, fileName)).catch((err: NodeJS.ErrnoException) => {
        if (err.code !== "ENOENT") throw err;
      });
    },
  };
}

export function blobStore(token: string): MediaStore {
  return {
    kind: "blob",
    async save(fileName, data, contentType) {
      await put(`${BLOB_PREFIX}${fileName}`, Buffer.from(data), {
        access: "private",
        contentType,
        addRandomSuffix: false,
        allowOverwrite: false,
        token,
      });
    },
    async read(fileName) {
      const res = await get(`${BLOB_PREFIX}${fileName}`, { access: "private", token });
      if (!res || res.statusCode !== 200) return null;
      return res.stream;
    },
    async remove(fileName) {
      await del(`${BLOB_PREFIX}${fileName}`, { token });
    },
  };
}

const unconfiguredStore: MediaStore = {
  kind: "unconfigured",
  async save() {
    throw new ApiError(
      503,
      "storage_not_configured",
      "Image storage is not set up yet. Connect a Vercel Blob store to this project, then try again."
    );
  },
  async read() {
    return null;
  },
  async remove() {},
};

export function mediaStore(): MediaStore {
  const token = blobToken();
  if (token) return blobStore(token);
  if (isVercel()) return unconfiguredStore;
  return diskStore(mediaRoot());
}
