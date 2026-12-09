import "server-only";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { badRequest, conflict, notFound } from "@/lib/api";
import { query, queryOne, run } from "@/lib/db";
import { uploadDir } from "@/lib/env";
import type { AdminSession } from "@/lib/auth/session";
import { logActivity } from "@/lib/security/audit";
import { MAX_UPLOAD_BYTES, SAFE_STORED_NAME, detectImageType, imageDimensions } from "@/lib/security/upload";

export interface MediaRow {
  id: number;
  file_name: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  alt_text: string;
  usage_rights: string | null;
  created_at: Date;
  uploaded_by_name: string | null;
}

export function mediaRoot(): string {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), uploadDir());
}

export async function listMedia(): Promise<MediaRow[]> {
  return query<MediaRow>(
    `SELECT m.*, u.name AS uploaded_by_name FROM media_assets m
       LEFT JOIN admin_users u ON u.id = m.uploaded_by ORDER BY m.created_at DESC`
  );
}

export async function listMediaOptions(): Promise<{ id: number; label: string }[]> {
  const rows = await query<{ id: number; alt_text: string; original_name: string }>(
    "SELECT id, alt_text, original_name FROM media_assets ORDER BY created_at DESC"
  );
  return rows.map((r) => ({ id: r.id, label: `${r.alt_text} (${r.original_name})` }));
}

export async function saveUpload(file: File, meta: { altText: string; usageRights: string | null }, session: AdminSession) {
  if (file.size > MAX_UPLOAD_BYTES) throw badRequest("Images must be 5 MB or smaller");
  if (file.size === 0) throw badRequest("The file is empty");
  const buf = new Uint8Array(await file.arrayBuffer());
  const type = detectImageType(buf);
  if (!type) throw badRequest("Only JPEG, PNG, WebP or GIF images are accepted");
  const dims = imageDimensions(buf, type.mime);
  const fileName = `${crypto.randomBytes(16).toString("hex")}.${type.ext}`;
  const dir = mediaRoot();
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(/*turbopackIgnore: true*/ dir, fileName), buf, { flag: "wx" });
  const originalName = path.basename(file.name || "upload").replace(/[^\w.\- ]+/g, "_").slice(0, 255);
  try {
    const res = await run(
      `INSERT INTO media_assets (file_name, original_name, mime_type, size_bytes, width, height, alt_text, usage_rights, uploaded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [fileName, originalName, type.mime, file.size, dims?.width ?? null, dims?.height ?? null, meta.altText, meta.usageRights, session.user.id]
    );
    await logActivity(session.user.id, "media.upload", `Uploaded image “${originalName}”`, { entityType: "media", entityId: res.insertId });
    return { id: res.insertId, fileName };
  } catch (err) {
    await fs.unlink(path.join(/*turbopackIgnore: true*/ dir, fileName)).catch(() => {});
    throw err;
  }
}

export async function updateMediaMeta(id: number, meta: { altText: string; usageRights: string | null }, session: AdminSession) {
  const res = await run("UPDATE media_assets SET alt_text = ?, usage_rights = ? WHERE id = ?", [meta.altText, meta.usageRights, id]);
  if (!res.affectedRows) throw notFound();
  await logActivity(session.user.id, "media.update", "Updated image details", { entityType: "media", entityId: id });
}

export async function deleteMedia(id: number, session: AdminSession) {
  const row = await queryOne<{ file_name: string; original_name: string }>("SELECT file_name, original_name FROM media_assets WHERE id = ?", [id]);
  if (!row) throw notFound();
  const [usage] = await query<{ n: number }>(
    `SELECT (SELECT COUNT(*) FROM courses WHERE image_media_id = ?) + (SELECT COUNT(*) FROM articles WHERE cover_media_id = ?)
          + (SELECT COUNT(*) FROM pages WHERE hero_media_id = ?) + (SELECT COUNT(*) FROM page_sections WHERE media_id = ?) AS n`,
    [id, id, id, id]
  );
  if (Number(usage.n) > 0) throw conflict("This image is in use. Remove it from content first.");
  await run("DELETE FROM media_assets WHERE id = ?", [id]);
  if (SAFE_STORED_NAME.test(row.file_name)) await fs.unlink(path.join(/*turbopackIgnore: true*/ mediaRoot(), row.file_name)).catch(() => {});
  await logActivity(session.user.id, "media.delete", `Deleted image “${row.original_name}”`, { entityType: "media", entityId: id });
}
