/**
 * Join class names, skipping falsy values.
 * Lightweight alternative to clsx for conditional Tailwind classes.
 */
export function cn(
  ...classes: Array<string | false | null | undefined>
): string {
  return classes.filter(Boolean).join(" ");
}

/** Format a year range for copyright notices, e.g. "2026" or "2026–2027". */
export function copyrightYears(startYear: number): string {
  const current = new Date().getFullYear();
  return current > startYear ? `${startYear}–${current}` : `${startYear}`;
}
