/**
 * next/image renders every image with the inline style attribute `color:transparent`
 * (it hides the alt text while the image loads). Style attributes cannot carry a
 * nonce, so production allows exactly that one declaration by its hash
 * ('unsafe-hashes' applies only to the listed hashes, not to inline styles in general).
 */
export const NEXT_IMAGE_STYLE_HASH = "'sha256-zlqnbDt84zf1iSefLU/ImC54isoprH/MRiVZGskwexk='"; // sha256("color:transparent")

/** Build the Content-Security-Policy header for a page response. */
export function buildCsp(nonce: string, isDev: boolean): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // Development only: the Next.js dev tools (error overlay and issue badge) style themselves with inline
    // styles. With a nonce present, browsers ignore 'unsafe-inline', so dev drops the nonce for styles.
    // Production keeps the strict nonce-only policy.
    isDev ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}' 'unsafe-hashes' ${NEXT_IMAGE_STYLE_HASH}`,
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    // Google Maps embed on the Contact page (only rendered once a verified location is enabled in Settings).
    "frame-src https://www.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
  ];
  if (!isDev) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}
