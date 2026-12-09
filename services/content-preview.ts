import "server-only";
import { query, queryOne } from "@/lib/db";
import { courseDetailFromRow } from "@/services/catalogue";
import { inputAsRow } from "@/services/content-store";
import { articleDetailFromRow, type ArticleRow } from "@/services/insights";
import type { ArticleDetail, CourseDetail } from "@/types";

/**
 * Admin-only previews of courses and articles in any status, rendered with the
 * public page design. For live content with changes awaiting approval, the
 * pending revision is shown. Callers must check permissions.
 */
type Row = Record<string, unknown>;
export type PreviewSource = "saved" | "pending_revision";

async function pendingRevision(type: "course" | "article", id: number): Promise<Row | null> {
  const rev = await queryOne<{ data: unknown }>(
    "SELECT data FROM content_revisions WHERE entity_type = ? AND entity_id = ? AND status = 'pending' ORDER BY id DESC LIMIT 1",
    [type, id]
  );
  if (!rev) return null;
  return (typeof rev.data === "string" ? JSON.parse(rev.data) : rev.data) as Row;
}

async function imageRef(mediaId: unknown): Promise<{ image_file: string | null; image_alt: string | null }> {
  const n = Number(mediaId);
  if (!Number.isInteger(n) || n < 1) return { image_file: null, image_alt: null };
  const m = await queryOne<{ file_name: string; alt_text: string }>("SELECT file_name, alt_text FROM media_assets WHERE id = ?", [n]);
  return { image_file: m?.file_name ?? null, image_alt: m?.alt_text ?? null };
}

export async function getCoursePreview(id: number): Promise<{ course: CourseDetail; source: PreviewSource; status: string } | null> {
  const base = await queryOne<Row>("SELECT * FROM courses WHERE id = ?", [id]);
  if (!base) return null;
  const rev = await pendingRevision("course", id);
  const row: Row = rev ? { ...base, ...inputAsRow("course", rev) } : { ...base };
  const [cat, img] = await Promise.all([
    row.category_id ? queryOne<{ name: string; slug: string }>("SELECT name, slug FROM course_categories WHERE id = ?", [row.category_id as number]) : null,
    imageRef(row.image_media_id),
  ]);
  Object.assign(row, { category_name: cat?.name ?? null, category_slug: cat?.slug ?? null, ...img });
  const modules = rev
    ? ((rev.modules as { title: string; description: string | null; durationText: string | null }[]) ?? []).map((m) => ({ title: m.title, description: m.description, duration_text: m.durationText }))
    : await query<{ title: string; description: string | null; duration_text: string | null }>(
        "SELECT title, description, duration_text FROM course_modules WHERE course_id = ? ORDER BY sort_order, id",
        [id]
      );
  return { course: courseDetailFromRow(row, modules), source: rev ? "pending_revision" : "saved", status: base.status as string };
}

export async function getArticlePreview(id: number): Promise<{ article: ArticleDetail; source: PreviewSource; status: string } | null> {
  const base = await queryOne<Row>("SELECT * FROM articles WHERE id = ?", [id]);
  if (!base) return null;
  const rev = await pendingRevision("article", id);
  const row: Row = rev ? { ...base, ...inputAsRow("article", rev) } : { ...base };
  const [img, relatedCourse] = await Promise.all([
    imageRef(row.cover_media_id),
    row.related_course_id ? queryOne<{ slug: string; title: string }>("SELECT slug, title FROM courses WHERE id = ?", [row.related_course_id as number]) : null,
  ]);
  Object.assign(row, img);
  // Related articles are left out of the preview: they depend on what is published when the article goes live.
  return { article: articleDetailFromRow(row as unknown as Parameters<typeof articleDetailFromRow>[0], relatedCourse, [] as ArticleRow[]), source: rev ? "pending_revision" : "saved", status: base.status as string };
}
