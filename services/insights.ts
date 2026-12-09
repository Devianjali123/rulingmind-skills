import "server-only";
import { cache } from "react";
import { likeContains, limitClause, query, queryOne } from "@/lib/db";
import { LIVE_SQL } from "@/lib/content/workflow";
import { INSIGHT_CATEGORIES } from "@/lib/validation/options";
import type { ArticleCardData, ArticleDetail } from "@/types";

export const INSIGHTS_PAGE_SIZE = 9;

export type ArticleRow = {
  id: number; slug: string; title: string; excerpt: string; category: string; author_name: string;
  published_at: Date | null; publish_at: Date | null; updated_at: Date; image_file: string | null; image_alt: string | null;
};

const COLS = `a.id, a.slug, a.title, a.excerpt, a.category, a.author_name, a.published_at, a.publish_at, a.updated_at,
  m.file_name AS image_file, m.alt_text AS image_alt`;

function toCard(r: ArticleRow): ArticleCardData {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    excerpt: r.excerpt,
    category: r.category,
    categoryLabel: (INSIGHT_CATEGORIES as Record<string, string>)[r.category] ?? r.category,
    author: r.author_name,
    publishedAt: r.published_at ?? r.publish_at,
    updatedAt: r.updated_at,
    image: r.image_file ? { src: `/media/${r.image_file}`, alt: r.image_alt ?? "" } : null,
  };
}

export async function listArticles(opts: { category?: string; page?: number; q?: string }) {
  const where = [LIVE_SQL("a")];
  const params: string[] = [];
  if (opts.category && opts.category in INSIGHT_CATEGORIES) {
    where.push("a.category = ?");
    params.push(opts.category);
  }
  const q = opts.q?.trim().slice(0, 100);
  if (q) {
    where.push("(a.title LIKE ? OR a.excerpt LIKE ?)");
    params.push(likeContains(q), likeContains(q));
  }
  const from = `FROM articles a LEFT JOIN media_assets m ON m.id = a.cover_media_id WHERE ${where.join(" AND ")}`;
  const [{ n }] = await query<{ n: number }>(`SELECT COUNT(*) AS n ${from}`, params);
  const total = Number(n);
  const pageCount = Math.max(1, Math.ceil(total / INSIGHTS_PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.trunc(opts.page || 1)), pageCount);
  const rows = await query<ArticleRow>(
    `SELECT ${COLS} ${from} ORDER BY COALESCE(a.published_at, a.publish_at) DESC ${limitClause(INSIGHTS_PAGE_SIZE, (page - 1) * INSIGHTS_PAGE_SIZE)}`,
    params
  );
  return { items: rows.map(toCard), total, page, pageCount };
}

export const getArticleBySlug = cache(async (slug: string): Promise<ArticleDetail | null> => {
  if (!/^[a-z0-9-]{1,160}$/.test(slug)) return null;
  const r = await queryOne<ArticleRow & { body: string; seo_title: string | null; seo_description: string | null; related_course_id: number | null }>(
    `SELECT ${COLS}, a.body, a.seo_title, a.seo_description, a.related_course_id
       FROM articles a LEFT JOIN media_assets m ON m.id = a.cover_media_id
      WHERE a.slug = ? AND ${LIVE_SQL("a")}`,
    [slug]
  );
  if (!r) return null;
  let relatedCourse: ArticleDetail["relatedCourse"] = null;
  if (r.related_course_id) {
    relatedCourse = await queryOne<{ slug: string; title: string }>(
      `SELECT c.slug, c.title FROM courses c WHERE c.id = ? AND ${LIVE_SQL("c")}`,
      [r.related_course_id]
    );
  }
  const related = await query<ArticleRow>(
    `SELECT ${COLS} FROM articles a LEFT JOIN media_assets m ON m.id = a.cover_media_id
      WHERE ${LIVE_SQL("a")} AND a.category = ? AND a.id <> ?
      ORDER BY COALESCE(a.published_at, a.publish_at) DESC ${limitClause(3)}`,
    [r.category, r.id]
  );
  return articleDetailFromRow(r, relatedCourse, related);
});

/** Builds an article page from an `articles` row joined with its cover image. Also used by the admin preview. */
export function articleDetailFromRow(
  r: ArticleRow & { body: string; seo_title: string | null; seo_description: string | null },
  relatedCourse: ArticleDetail["relatedCourse"],
  related: ArticleRow[]
): ArticleDetail {
  return {
    ...toCard(r),
    body: r.body,
    seoTitle: r.seo_title,
    seoDescription: r.seo_description,
    relatedCourse,
    related: related.map(toCard),
  };
}

export async function getLiveArticleSlugs(): Promise<{ slug: string; updated_at: Date }[]> {
  return query(`SELECT a.slug, a.updated_at FROM articles a WHERE ${LIVE_SQL("a")}`);
}
