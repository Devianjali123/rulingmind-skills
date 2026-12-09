import "server-only";
import { cache } from "react";
import { DatabaseUnavailableError, query, run, withTransaction } from "@/lib/db";
import type { AdminSession } from "@/lib/auth/session";
import { LIVE_SQL } from "@/lib/content/workflow";
import { SYSTEM_PAGES } from "@/lib/content/page-defaults";
import { LINK_TOKENS } from "@/lib/content/sections";
import { LEARNER_LOGIN_PATH, resolveHref, type LinkTokenSettings } from "@/lib/content/links";
import { logActivity } from "@/lib/security/audit";
import { footerSchema, navigationSchema, type FooterColumn, type NavItem, type NavLinkCheck } from "@/lib/validation/navigation";
import type { NavLink } from "@/types";
import { DEFAULT_NAVIGATION } from "@/utils/constants";

/** Fixed routes that always exist (no database record needed). */
const FIXED_PATHS = new Set([
  ...Object.values(SYSTEM_PAGES)
    .map((p) => p.path)
    .filter((p) => !p.includes("…")),
  "/privacy/requests",
  LEARNER_LOGIN_PATH,
]);

function parseItems(raw: string | null | undefined): NavItem[] | null {
  if (!raw) return null;
  try {
    const parsed = navigationSchema.safeParse({ items: JSON.parse(raw) });
    return parsed.success ? parsed.data.items : null;
  } catch {
    return null;
  }
}

function parseFooter(raw: string | null | undefined): FooterColumn[] | null {
  if (!raw) return null;
  try {
    const parsed = footerSchema.safeParse({ items: JSON.parse(raw) });
    return parsed.success ? parsed.data.items : null;
  } catch {
    return null;
  }
}

const defaults = (): NavItem[] => DEFAULT_NAVIGATION.map((l) => ({ label: l.label, href: l.href, visible: true, children: [] }));

/** The footer as it was built into the code before it became editable (used until a footer menu is published). */
export const DEFAULT_FOOTER: FooterColumn[] = [
  {
    label: "Courses",
    visible: true,
    autoCategories: true,
    children: [
      { label: "All courses", href: "/courses", visible: true },
      { label: "Projects & Workshops", href: "/projects-workshops", visible: true },
    ],
  },
  {
    label: "Work with us",
    visible: true,
    autoCategories: false,
    children: [
      { label: "Training for teams", href: "/corporate-training", visible: true },
      { label: "College partnerships", href: "/college-partnerships", visible: true },
      { label: "Insights", href: "/insights", visible: true },
      { label: "About Skills", href: "/about", visible: true },
    ],
  },
  {
    label: "Learners",
    visible: true,
    autoCategories: false,
    children: [
      { label: "Learner Login", href: "@learner-login", visible: true },
      { label: "Login help", href: "@lms-help", visible: true },
      { label: "Internships", href: "@internships", visible: true },
      { label: "Contact us", href: "/contact", visible: true },
    ],
  },
  {
    label: "Privacy & legal",
    visible: true,
    autoCategories: false,
    children: [
      { label: "Privacy notice", href: "/privacy", visible: true },
      { label: "Your privacy rights", href: "/privacy/requests", visible: true },
      { label: "Terms of use", href: "/terms", visible: true },
      { label: "Accessibility feedback", href: "@accessibility-email", visible: true },
    ],
  },
];

type MenuKey = "main" | "footer";
const KEYS: Record<MenuKey, { live: string; draft: string; label: string; action: string }> = {
  main: { live: "navigation.main", draft: "navigation.draft", label: "main navigation", action: "navigation" },
  footer: { live: "navigation.footer", draft: "navigation.footer_draft", label: "footer menu", action: "footer" },
};

/** One query for every menu setting, shared by the header and footer within a request. */
const readSettings = cache(async (): Promise<Map<string, string | null>> => {
  const rows = await query<{ setting_key: string; setting_value: string | null }>(
    "SELECT setting_key, setting_value FROM site_settings WHERE setting_key IN ('navigation.main', 'navigation.draft', 'navigation.footer', 'navigation.footer_draft')"
  );
  return new Map(rows.map((r) => [r.setting_key, r.setting_value]));
});

/** Admin view: the published menu and any unpublished draft. */
export async function getNavigationState() {
  const s = await readSettings();
  const published = parseItems(s.get("navigation.main")) ?? defaults();
  const draft = parseItems(s.get("navigation.draft"));
  return { published, draft, editing: draft ?? published, hasDraft: Boolean(draft), publishedIsDefault: !parseItems(s.get("navigation.main")) };
}

/** Admin view of the footer menu. `available` is false until migration 007 adds its settings rows. */
export async function getFooterState() {
  const s = await readSettings();
  const published = parseFooter(s.get("navigation.footer")) ?? DEFAULT_FOOTER;
  const draft = parseFooter(s.get("navigation.footer_draft"));
  return {
    published,
    draft,
    editing: draft ?? published,
    hasDraft: Boolean(draft),
    publishedIsDefault: !parseFooter(s.get("navigation.footer")),
    available: s.has("navigation.footer") && s.has("navigation.footer_draft"),
  };
}

async function saveMenu(menu: MenuKey, items: unknown[], action: "draft" | "publish", session: AdminSession) {
  const k = KEYS[menu];
  const json = JSON.stringify(items);
  await withTransaction(async (conn) => {
    const target = action === "publish" ? k.live : k.draft;
    const res = await run("UPDATE site_settings SET setting_value = ?, updated_by = ? WHERE setting_key = ?", [json, session.user.id, target], conn);
    if (!res.affectedRows) throw new Error(`${target} setting is missing. Run the database migrations.`);
    if (action === "publish") await run("UPDATE site_settings SET setting_value = NULL, updated_by = ? WHERE setting_key = ?", [session.user.id, k.draft], conn);
    await logActivity(
      session.user.id,
      `${k.action}.${action}`,
      action === "publish" ? `Published ${k.label} (${items.length} items)` : `Saved ${k.label} draft (${items.length} items)`,
      { entityType: "settings", entityId: k.live, metadata: { items }, conn }
    );
  });
}

export const saveNavigation = (items: NavItem[], action: "draft" | "publish", session: AdminSession) => saveMenu("main", items, action, session);
export const saveFooterMenu = (items: FooterColumn[], action: "draft" | "publish", session: AdminSession) => saveMenu("footer", items, action, session);

async function discardDraft(menu: MenuKey, session: AdminSession) {
  const k = KEYS[menu];
  await run("UPDATE site_settings SET setting_value = NULL, updated_by = ? WHERE setting_key = ?", [session.user.id, k.draft]);
  await logActivity(session.user.id, `${k.action}.discard`, `Discarded ${k.label} draft`, { entityType: "settings", entityId: k.live });
}
export const discardNavigationDraft = (session: AdminSession) => discardDraft("main", session);
export const discardFooterDraft = (session: AdminSession) => discardDraft("footer", session);

/* ───────── link checking ───────── */

interface LiveIndex {
  customLive: Set<string>;
  customAll: Set<string>;
  courses: Set<string>;
  coursesAll: Set<string>;
  articles: Set<string>;
  articlesAll: Set<string>;
}

const EMPTY_INDEX: LiveIndex = { customLive: new Set(), customAll: new Set(), courses: new Set(), coursesAll: new Set(), articles: new Set(), articlesAll: new Set() };

/** Published/unpublished slugs. Cached per request, so the header and footer share one lookup. */
const liveIndex = cache(async (): Promise<LiveIndex> => {
  const [pages, courses, articles] = await Promise.all([
    query<{ slug: string; live: number }>(`SELECT p.slug, (${LIVE_SQL("p")}) AS live FROM pages p WHERE p.page_kind = 'custom'`),
    query<{ slug: string; live: number }>(`SELECT c.slug, (${LIVE_SQL("c")}) AS live FROM courses c`),
    query<{ slug: string; live: number }>(`SELECT a.slug, (${LIVE_SQL("a")}) AS live FROM articles a`),
  ]);
  const split = (rows: { slug: string; live: number }[]) => [new Set(rows.filter((r) => Number(r.live) === 1).map((r) => r.slug)), new Set(rows.map((r) => r.slug))];
  const [customLive, customAll] = split(pages);
  const [cLive, cAll] = split(courses);
  const [aLive, aAll] = split(articles);
  return { customLive, customAll, courses: cLive, coursesAll: cAll, articles: aLive, articlesAll: aAll };
});

const pathOf = (href: string) => href.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
const isExternal = (href: string) => /^(https?:|mailto:)/.test(href);

/** True when a link's status can only be known from the database (courses, articles, custom pages). */
const needsIndex = (href: string) => !(href in LINK_TOKENS) && !isExternal(href) && !FIXED_PATHS.has(pathOf(href));

/** Loads the slug index only when some link points at a course, article or custom page. */
const indexFor = (hrefs: string[]): Promise<LiveIndex> => (hrefs.some(needsIndex) ? liveIndex() : Promise.resolve(EMPTY_INDEX));

function checkOne(href: string, idx: LiveIndex, tokens: LinkTokenSettings): NavLinkCheck {
  if (href in LINK_TOKENS) {
    if (!resolveHref(href, tokens)) return { href, status: "token_unset", message: "The matching value is empty in Settings, so this item is hidden." };
    return { href, status: "token", message: LINK_TOKENS[href as keyof typeof LINK_TOKENS] };
  }
  if (isExternal(href)) return { href, status: "external", message: "External website (not checked automatically)." };
  const path = pathOf(href);
  if (FIXED_PATHS.has(path)) return { href, status: "ok", message: "Built-in page." };
  let m = /^\/courses\/([a-z0-9-]+)$/.exec(path);
  if (m) {
    if (idx.courses.has(m[1])) return { href, status: "ok", message: "Published course." };
    return idx.coursesAll.has(m[1])
      ? { href, status: "unpublished", message: "This course is not published, so the item is hidden from visitors." }
      : { href, status: "missing", message: "No course has this address." };
  }
  m = /^\/insights\/([a-z0-9-]+)$/.exec(path);
  if (m) {
    if (idx.articles.has(m[1])) return { href, status: "ok", message: "Published article." };
    return idx.articlesAll.has(m[1])
      ? { href, status: "unpublished", message: "This article is not published, so the item is hidden from visitors." }
      : { href, status: "missing", message: "No article has this address." };
  }
  m = /^\/([a-z0-9-]+)$/.exec(path);
  if (m) {
    if (idx.customLive.has(m[1])) return { href, status: "ok", message: "Published custom page." };
    if (idx.customAll.has(m[1])) return { href, status: "unpublished", message: "This page is not published, so the item is hidden from visitors." };
  }
  return { href, status: "missing", message: "No page exists at this address. The link would show “Page not found”." };
}

type LinkTree = { href?: string; children: { href: string }[] }[];
const allHrefs = (items: LinkTree) => items.flatMap((it) => [...(it.href ? [it.href] : []), ...it.children.map((c) => c.href)]);

/** Status of every link in a menu (for editor warnings). */
export async function checkNavigationLinks(items: LinkTree, tokens: LinkTokenSettings): Promise<Record<string, NavLinkCheck>> {
  const hrefs = allHrefs(items);
  const idx = await indexFor(hrefs);
  const out: Record<string, NavLinkCheck> = {};
  for (const h of hrefs) out[h] ??= checkOne(h, idx, tokens);
  return out;
}

/** Does any menu (header or footer, published or draft) link to this path? Used to warn before a page address changes. */
export async function navigationLinksTo(path: string): Promise<boolean> {
  const [nav, footer] = await Promise.all([getNavigationState(), getFooterState()]);
  const hit = (items: LinkTree) => allHrefs(items).some((h) => h.split(/[?#]/)[0] === path);
  return [nav.published, nav.draft, footer.published, footer.draft].some((m) => m && hit(m));
}

/** A link as visitors get it, or null when it must be hidden (missing/unpublished page, empty setting). */
function publicHref(href: string, idx: LiveIndex, tokens: LinkTokenSettings): string | null {
  const c = checkOne(href, idx, tokens);
  if (c.status === "missing" || c.status === "unpublished" || c.status === "token_unset") return null;
  return resolveHref(href, tokens);
}

/**
 * The menu visitors see: published items only, without hidden entries or
 * links to unpublished/missing pages; link tokens resolved from Settings.
 */
export const getPublicNavigation = cache(async (tokens: LinkTokenSettings): Promise<NavLink[]> => {
  let items: NavItem[];
  let idx: LiveIndex;
  try {
    const s = await readSettings();
    items = (parseItems(s.get("navigation.main")) ?? defaults()).filter((i) => i.visible);
    idx = await indexFor(allHrefs(items));
  } catch (err) {
    if (!(err instanceof DatabaseUnavailableError)) console.error("[navigation] failed to load:", err);
    return DEFAULT_NAVIGATION;
  }
  return items.flatMap((i) => {
    const children = i.children.filter((c) => c.visible).flatMap((c) => {
      const href = publicHref(c.href, idx, tokens);
      return href ? [{ label: c.label, href }] : [];
    });
    const href = publicHref(i.href, idx, tokens);
    if (!href && !children.length) return [];
    return [{ label: i.label, href: href ?? children[0].href, ...(children.length ? { children } : {}) }];
  });
});

export interface PublicFooterColumn {
  title: string;
  /** List the active course categories before this column's links. */
  autoCategories: boolean;
  links: { label: string; href: string }[];
}

/** The published footer menu for visitors, resolved like the header menu. Falls back to the built-in footer. */
export const getPublicFooter = cache(async (tokens: LinkTokenSettings): Promise<PublicFooterColumn[]> => {
  let columns = DEFAULT_FOOTER;
  let idx = EMPTY_INDEX;
  try {
    const s = await readSettings();
    columns = (parseFooter(s.get("navigation.footer")) ?? DEFAULT_FOOTER).filter((c) => c.visible);
    idx = await indexFor(columns.flatMap((c) => c.children.filter((x) => x.visible).map((x) => x.href)));
  } catch (err) {
    if (!(err instanceof DatabaseUnavailableError)) console.error("[footer] failed to load:", err);
  }
  return columns.map((c) => ({
    title: c.label,
    autoCategories: c.autoCategories,
    links: c.children
      .filter((x) => x.visible)
      .flatMap((x) => {
        const href = publicHref(x.href, idx, tokens);
        return href ? [{ label: x.label, href }] : [];
      }),
  }));
});
