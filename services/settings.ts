import "server-only";
import "@/lib/validation/zod-setup";
import { cache } from "react";
import { z } from "zod";
import { badRequest, forbidden } from "@/lib/api";
import { DatabaseUnavailableError, query, run, withTransaction } from "@/lib/db";
import type { Permission } from "@/lib/auth/permissions";
import type { AdminSession } from "@/lib/auth/session";
import { logActivity } from "@/lib/security/audit";
import { safeHref } from "@/lib/validation/admin";
import { LMS_URL_DEFAULT, INTERNSHIPS_URL_DEFAULT } from "@/utils/constants";

export interface SettingRow {
  setting_key: string;
  setting_value: string | null;
  value_type: "string" | "text" | "json" | "number" | "boolean" | "url" | "email";
  group_name: string;
  label: string;
  description: string | null;
  is_public: number;
  sort_order: number;
  updated_at: Date;
}

/** Which permission may edit each settings group. */
export const SETTINGS_GROUP_PERMISSION: Record<string, Permission> = {
  contact: "settings.content",
  legal: "settings.content",
  social: "settings.content",
  seo: "settings.content",
  links: "settings.content",
  layout: "settings.content",
  navigation: "navigation.manage",
  integrations: "settings.manage",
  privacy: "settings.manage",
  retention: "settings.manage",
};

export const getAllSettings = cache(async (): Promise<SettingRow[]> => {
  return query<SettingRow>("SELECT * FROM site_settings ORDER BY group_name, sort_order, setting_key");
});

export interface PublicSettings {
  contactEmail: string | null;
  contactPhone: string | null;
  contactAddress: string | null;
  /** Verified map location; the map shows only when mapEnabled is also true. */
  mapQuery: string | null;
  mapEnabled: boolean;
  accessibilityEmail: string | null;
  legalEntityName: string | null;
  legalRegistration: string | null;
  grievanceOfficer: string | null;
  grievanceEmail: string | null;
  social: { label: string; href: string }[];
  lmsUrl: string;
  lmsHelpUrl: string | null;
  lmsUnavailableMessage: string | null;
  internshipsUrl: string | null;
  seoDefaultTitle: string;
  seoDefaultDescription: string | null;
  /** Header and footer text (Settings → Header and footer). Null keeps the built-in wording. */
  loginLabel: string | null;
  footerDescription: string | null;
  footerTagline: string | null;
  copyrightHolder: string | null;
  footerShowContact: boolean;
  footerShowSocial: boolean;
  noticeVersion: string;
  available: boolean; // false when the database could not be reached
}

const FALLBACK: PublicSettings = {
  contactEmail: null,
  contactPhone: null,
  contactAddress: null,
  mapQuery: null,
  mapEnabled: false,
  accessibilityEmail: null,
  legalEntityName: null,
  legalRegistration: null,
  grievanceOfficer: null,
  grievanceEmail: null,
  social: [],
  lmsUrl: LMS_URL_DEFAULT,
  lmsHelpUrl: null,
  lmsUnavailableMessage: null,
  internshipsUrl: INTERNSHIPS_URL_DEFAULT,
  seoDefaultTitle: "RULINGMIND Skills",
  seoDefaultDescription: null,
  loginLabel: null,
  footerDescription: null,
  footerTagline: null,
  copyrightHolder: null,
  footerShowContact: true,
  footerShowSocial: true,
  noticeVersion: "2026-12-draft",
  available: false,
};

/** Settings safe to render publicly. Falls back to defaults if the DB is unavailable. */
export const getPublicSettings = cache(async (): Promise<PublicSettings> => {
  let rows: SettingRow[];
  try {
    rows = await getAllSettings();
  } catch (err) {
    if (err instanceof DatabaseUnavailableError) return FALLBACK;
    console.error("[settings] failed to load:", err);
    return FALLBACK;
  }
  const map = new Map(rows.filter((r) => r.is_public === 1).map((r) => [r.setting_key, r.setting_value?.trim() || null]));
  const get = (k: string) => map.get(k) ?? null;
  const socialKeys: [string, string][] = [
    ["LinkedIn", "social.linkedin"],
    ["YouTube", "social.youtube"],
    ["Instagram", "social.instagram"],
    ["X", "social.x"],
  ];
  const social = socialKeys.flatMap(([label, key]) => {
    const href = get(key);
    return href ? [{ label, href }] : [];
  });

  return {
    contactEmail: get("contact.email"),
    contactPhone: get("contact.phone"),
    contactAddress: get("contact.address"),
    mapQuery: get("contact.map_query"),
    mapEnabled: get("contact.map_enabled") === "true",
    accessibilityEmail: get("contact.accessibility_email"),
    legalEntityName: get("legal.entity_name"),
    legalRegistration: get("legal.registration"),
    grievanceOfficer: get("grievance.officer_name"),
    grievanceEmail: get("grievance.email"),
    social,
    lmsUrl: get("links.lms_url") ?? LMS_URL_DEFAULT,
    lmsHelpUrl: get("links.lms_help_url"),
    lmsUnavailableMessage: get("links.lms_unavailable_message"),
    internshipsUrl: get("links.internships_url"),
    seoDefaultTitle: get("seo.default_title") ?? "RULINGMIND Skills",
    seoDefaultDescription: get("seo.default_description"),
    loginLabel: get("header.login_label"),
    footerDescription: get("footer.description"),
    footerTagline: get("footer.tagline"),
    copyrightHolder: get("footer.copyright_holder"),
    footerShowContact: get("footer.show_contact") !== "false",
    footerShowSocial: get("footer.show_social") !== "false",
    noticeVersion: get("privacy.notice_version") ?? FALLBACK.noticeVersion,
    available: true,
  };
});

/** Server-only setting (e.g. retention values, notification mailbox). */
export async function getSettingValue(key: string): Promise<string | null> {
  const rows = await query<{ setting_value: string | null }>("SELECT setting_value FROM site_settings WHERE setting_key = ?", [key]);
  return rows[0]?.setting_value?.trim() || null;
}

export async function getNumberSetting(key: string, fallback: number): Promise<number> {
  const v = Number(await getSettingValue(key));
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

function validateValue(row: SettingRow, value: string | null): string | null {
  if (value === null || value.trim() === "") return null;
  const v = value.trim();
  const check = (ok: boolean, msg: string) => {
    if (!ok) throw badRequest(`${row.label}: ${msg}`, { [row.setting_key]: msg });
  };
  switch (row.value_type) {
    case "email":
      check(z.email().safeParse(v).success && v.length <= 254, "enter a valid email address");
      break;
    case "url":
      check(safeHref.safeParse(v).success && /^https?:\/\//.test(v), "enter a full https:// URL");
      break;
    case "number":
      check(/^\d{1,6}$/.test(v), "enter a whole number");
      break;
    case "boolean":
      check(v === "true" || v === "false", "must be true or false");
      break;
    case "json":
      try {
        JSON.parse(v);
      } catch {
        check(false, "must be valid JSON");
      }
      break;
    case "string":
      check(v.length <= 300, "must be at most 300 characters");
      break;
    default:
      check(v.length <= 5000, "must be at most 5000 characters");
  }
  return v;
}

export async function updateSettings(values: Record<string, string | null>, session: AdminSession): Promise<string[]> {
  const rows = await getAllSettings();
  const byKey = new Map(rows.map((r) => [r.setting_key, r]));
  const changed: string[] = [];
  const updates: [string, string | null][] = [];
  for (const [key, raw] of Object.entries(values)) {
    const row = byKey.get(key);
    if (!row) throw badRequest(`Unknown setting: ${key}`);
    if (row.group_name === "navigation") throw badRequest("The menu is edited in Admin → Navigation, where it is validated and published.");
    const perm = SETTINGS_GROUP_PERMISSION[row.group_name] ?? "settings.manage";
    if (!session.permissions.has(perm)) throw forbidden(`You cannot change ${row.label}`);
    const v = validateValue(row, raw);
    if (v !== (row.setting_value?.trim() || null)) {
      updates.push([key, v]);
      changed.push(key);
    }
  }
  if (!updates.length) return [];
  await withTransaction(async (conn) => {
    for (const [key, v] of updates) {
      await run("UPDATE site_settings SET setting_value = ?, updated_by = ? WHERE setting_key = ?", [v, session.user.id, key], conn);
    }
    await logActivity(session.user.id, "settings.update", `Updated settings: ${changed.join(", ")}`, {
      entityType: "settings", metadata: { keys: changed }, conn,
    });
  });
  return changed;
}
