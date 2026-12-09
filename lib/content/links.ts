/**
 * Link helpers shared by the page renderer and navigation.
 * Link tokens let editors point at destinations configured in Settings.
 */
export const LEARNER_LOGIN_PATH = "/learner-login";

/** Settings that link tokens resolve to (a subset of PublicSettings). */
export interface LinkTokenSettings {
  internshipsUrl: string | null;
  lmsHelpUrl?: string | null;
  accessibilityEmail?: string | null;
}

/** Resolves a link token to its URL; null when the token's setting is empty. Other links pass through. */
export function resolveHref(href: string | null | undefined, settings: LinkTokenSettings): string | null {
  if (!href) return null;
  if (href === "@learner-login") return LEARNER_LOGIN_PATH;
  if (href === "@internships") return settings.internshipsUrl || null;
  if (href === "@lms-help") return settings.lmsHelpUrl || null;
  if (href === "@accessibility-email") return settings.accessibilityEmail ? `mailto:${settings.accessibilityEmail}` : null;
  return href;
}

export const isExternalHref = (href: string) => /^(https?:|mailto:)/i.test(href);

/** Google Maps embed (no API key). Only used for a verified location set in Settings. */
export const mapEmbedUrl = (query: string) => `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
export const mapDirectionsUrl = (query: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`;
