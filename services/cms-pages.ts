import "server-only";
import { cache } from "react";
import { DatabaseUnavailableError, query, queryOne } from "@/lib/db";
import { LIVE_SQL } from "@/lib/content/workflow";
import { pageSectionSchema, sectionContentSchema, type PageSectionInput } from "@/lib/content/sections";
import type { CmsPage, CmsSection, ImageRef } from "@/types";

type Row = Record<string, unknown>;

function parseContent(raw: unknown) {
  let v: unknown = raw;
  if (typeof raw === "string") {
    try {
      v = JSON.parse(raw);
    } catch {
      v = {};
    }
  }
  const parsed = sectionContentSchema.safeParse(v ?? {});
  return parsed.success ? parsed.data : sectionContentSchema.parse({});
}

function sectionFromRow(s: Row): CmsSection {
  return {
    id: s.id as number,
    type: ((s.section_type as string) || "text") as CmsSection["type"],
    anchor: (s.section_key as string) || null,
    eyebrow: (s.eyebrow as string) || null,
    heading: (s.heading as string) || null,
    body: (s.body as string) || null,
    ctaLabel: (s.cta_label as string) || null,
    ctaHref: (s.cta_href as string) || null,
    image: s.media_file ? { src: `/media/${s.media_file}`, alt: (s.media_alt as string) ?? "" } : null,
    background: ((s.background as string) || "auto") as CmsSection["background"],
    content: parseContent(s.content),
  };
}

function pageFromRow(p: Row, sections: CmsSection[]): CmsPage {
  return {
    id: p.id as number,
    slug: p.slug as string,
    kind: (p.page_kind as CmsPage["kind"]) ?? "system",
    title: p.title as string,
    heroEyebrow: (p.hero_eyebrow as string) || null,
    heroHeading: (p.hero_heading as string) || null,
    heroBody: (p.hero_body as string) || null,
    heroCtaLabel: (p.hero_cta_label as string) || null,
    heroCtaHref: (p.hero_cta_href as string) || null,
    heroSecondaryLabel: (p.hero_secondary_label as string) || null,
    heroSecondaryHref: (p.hero_secondary_href as string) || null,
    heroImage: p.hero_file ? { src: `/media/${p.hero_file}`, alt: (p.hero_alt as string) ?? "" } : null,
    seoTitle: (p.seo_title as string) || null,
    seoDescription: (p.seo_description as string) || null,
    updatedAt: p.updated_at as Date,
    publishedAt: (p.published_at as Date) ?? null,
    sections,
  };
}

const PAGE_SQL = `SELECT p.*, m.file_name AS hero_file, m.alt_text AS hero_alt
                    FROM pages p LEFT JOIN media_assets m ON m.id = p.hero_media_id`;
const SECTION_SQL = `SELECT s.*, m.file_name AS media_file, m.alt_text AS media_alt
                       FROM page_sections s LEFT JOIN media_assets m ON m.id = s.media_id`;

async function loadLive(where: string, params: (string | number)[]): Promise<CmsPage | null> {
  try {
    const p = await queryOne<Row>(`${PAGE_SQL} WHERE ${where} AND ${LIVE_SQL("p")}`, params);
    if (!p) return null;
    const sections = await query<Row>(`${SECTION_SQL} WHERE s.page_id = ? AND s.is_visible = 1 ORDER BY s.sort_order, s.id`, [p.id as number]);
    return pageFromRow(p, sections.map(sectionFromRow));
  } catch (err) {
    if (err instanceof DatabaseUnavailableError) return null;
    throw err;
  }
}

/**
 * Published CMS content for a fixed site route. Returns null when the page has
 * not been published yet (the route then renders its built-in default content)
 * or when the database is unavailable.
 */
export const getPublishedPage = cache((slug: string) => loadLive("p.slug = ? AND p.page_kind = 'system'", [slug]));

/** A published editor-created page served at /{slug}. */
export const getPublishedCustomPage = cache((slug: string) => loadLive("p.slug = ? AND p.page_kind = 'custom'", [slug]));

export async function getLiveCustomPages(): Promise<{ slug: string; title: string; updated_at: Date }[]> {
  try {
    return await query(`SELECT p.slug, p.title, p.updated_at FROM pages p WHERE p.page_kind = 'custom' AND ${LIVE_SQL("p")} ORDER BY p.title`);
  } catch (err) {
    if (err instanceof DatabaseUnavailableError) return [];
    throw err;
  }
}

/**
 * Preview: the latest saved state of a page, including hidden sections marked
 * as such. For a live page with changes awaiting approval, the pending
 * revision is shown instead. Admin-only (the caller checks permissions).
 */
export async function getPreviewPage(id: number): Promise<{ page: CmsPage; source: "saved" | "pending_revision"; status: string } | null> {
  const p = await queryOne<Row>(`${PAGE_SQL} WHERE p.id = ?`, [id]);
  if (!p) return null;
  const rev = await queryOne<{ data: unknown }>(
    "SELECT data FROM content_revisions WHERE entity_type = 'page' AND entity_id = ? AND status = 'pending' ORDER BY id DESC LIMIT 1",
    [id]
  );
  if (rev) {
    const data = (typeof rev.data === "string" ? JSON.parse(rev.data) : rev.data) as Row;
    const sectionsIn = ((data.sections as unknown[]) ?? []).map((s) => pageSectionSchema.safeParse(s)).flatMap((r) => (r.success ? [r.data] : []));
    const mediaIds = [data.heroMediaId, ...sectionsIn.map((s) => s.mediaId)].filter((x): x is number => typeof x === "number");
    const media = new Map<number, ImageRef>();
    if (mediaIds.length) {
      const rows = await query<{ id: number; file_name: string; alt_text: string }>(
        `SELECT id, file_name, alt_text FROM media_assets WHERE id IN (${mediaIds.map(() => "?").join(", ")})`,
        mediaIds
      );
      for (const r of rows) media.set(r.id, { src: `/media/${r.file_name}`, alt: r.alt_text });
    }
    const page = pageFromRow(
      {
        ...p,
        title: data.title ?? p.title,
        hero_heading: data.heroHeading, hero_body: data.heroBody, hero_cta_label: data.heroCtaLabel, hero_cta_href: data.heroCtaHref,
        hero_eyebrow: data.heroEyebrow, hero_secondary_label: data.heroSecondaryLabel, hero_secondary_href: data.heroSecondaryHref,
        hero_file: null, seo_title: data.seoTitle, seo_description: data.seoDescription,
      },
      sectionsIn.filter((s) => s.isVisible).map((s, i) => sectionFromInput(s, `rev-${i}`, s.mediaId ? media.get(s.mediaId) ?? null : null))
    );
    if (typeof data.heroMediaId === "number") page.heroImage = media.get(data.heroMediaId) ?? null;
    return { page, source: "pending_revision", status: p.status as string };
  }
  const sections = await query<Row>(`${SECTION_SQL} WHERE s.page_id = ? AND s.is_visible = 1 ORDER BY s.sort_order, s.id`, [id]);
  return { page: pageFromRow(p, sections.map(sectionFromRow)), source: "saved", status: p.status as string };
}

/** Converts validated editor input (or a code default) into a renderable section. */
export function sectionFromInput(s: PageSectionInput, id: string, image: ImageRef | null = null): CmsSection {
  return {
    id,
    type: s.type,
    anchor: s.sectionKey,
    eyebrow: s.eyebrow,
    heading: s.heading,
    body: s.body,
    ctaLabel: s.ctaLabel,
    ctaHref: s.ctaHref,
    image,
    background: s.background,
    content: s.content,
  };
}
