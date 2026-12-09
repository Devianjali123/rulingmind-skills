import "@/lib/validation/zod-setup";
import { z } from "zod";
import { LINK_TOKENS } from "@/lib/content/sections";

/**
 * Main menu configuration (Admin → Navigation). Stored as JSON in
 * site_settings: `navigation.draft` (unpublished edits) and `navigation.main`
 * (what the website shows). Older menus saved as plain {label, href} items
 * still parse: new fields have defaults.
 */

/** Site path (optionally with ?query or #anchor), link token, or full https:// URL. */
export const navHref = z
  .string()
  .trim()
  .min(1, "Link is required")
  .max(500)
  .refine((v) => {
    if (v in LINK_TOKENS) return true;
    if (v.startsWith("/")) return !v.startsWith("//") && !v.includes("\\");
    try {
      const u = new URL(v);
      return u.protocol === "https:" || u.protocol === "http:";
    } catch {
      return false;
    }
  }, "Use a site path starting with /, a full https:// link, or a link token");

const label = z.string().trim().min(1, "Label is required").max(40, "Label must be at most 40 characters");

export const navChildSchema = z.object({
  label,
  href: navHref,
  visible: z.boolean().default(true),
});

export const navItemSchema = navChildSchema.extend({
  /** Dropdown entries. A top-level item with children opens a submenu; its own link stays reachable as the first entry. */
  children: z.array(navChildSchema).max(10, "Use at most 10 submenu items").default([]),
});

export const navigationSchema = z.object({
  items: z.array(navItemSchema).min(1, "Add at least one menu item").max(12, "Use at most 12 menu items"),
});

export const navigationSaveSchema = navigationSchema.extend({
  action: z.enum(["draft", "publish"]).default("draft"),
});

/**
 * Footer menu: link columns, stored like the main menu in site_settings
 * (`navigation.footer_draft` → `navigation.footer`). A column can also list the
 * active course categories automatically, before its own links.
 */
export const footerColumnSchema = z.object({
  label: z.string().trim().min(1, "Column heading is required").max(40, "Heading must be at most 40 characters"),
  visible: z.boolean().default(true),
  autoCategories: z.boolean().default(false),
  children: z.array(navChildSchema).max(10, "Use at most 10 links per column").default([]),
});

export const footerSchema = z.object({
  items: z.array(footerColumnSchema).min(1, "Add at least one column").max(5, "Use at most 5 columns"),
});

export const footerSaveSchema = footerSchema.extend({
  action: z.enum(["draft", "publish"]).default("draft"),
});

export type FooterColumn = z.infer<typeof footerColumnSchema>;

export type NavItem = z.infer<typeof navItemSchema>;
export type NavChild = z.infer<typeof navChildSchema>;

export type NavLinkStatus = "ok" | "external" | "token" | "unpublished" | "missing" | "token_unset";
export interface NavLinkCheck {
  href: string;
  status: NavLinkStatus;
  message: string;
}

/** Warnings an editor must see (anything except "ok"/"external"/"token"). */
export const isNavProblem = (s: NavLinkStatus) => s === "unpublished" || s === "missing" || s === "token_unset";
