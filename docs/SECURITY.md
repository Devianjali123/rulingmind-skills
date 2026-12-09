# Security

This document describes the controls **implemented in the code** and the
**external configuration still required**. Nothing listed under "Not active"
should be described to anyone as being in place.

## Implemented in the application (verified locally)

The verification evidence is the automated tests (`tests/unit`, `tests/integration`) and the
end-to-end smoke test (`tests/smoke/smoke.mjs`: 75 checks). None of these has
been verified on a production deployment yet.

| Area | Control |
|---|---|
| SQL injection | Every query uses prepared statements (`mysql2` `execute`). Table and column names come only from fixed allow-lists. LIMIT and OFFSET are validated integers. |
| XSS | React escapes all output. CMS text is parsed into React elements, never injected as HTML (no `dangerouslySetInnerHTML` for user content). JSON-LD escapes `<`. |
| Content-Security-Policy | A nonce is generated per request in `proxy.ts`: `script-src 'self' 'nonce-…' 'strict-dynamic'` (no `unsafe-inline`; `unsafe-eval` in development only). Also `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, and `upgrade-insecure-requests` in production. API responses use `default-src 'none'`. |
| Other headers | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`. HSTS (2 years) is sent in production only. `X-Powered-By` is removed. Admin pages also send `noindex` and `no-store`. |
| CSRF | State-changing requests must carry a same-origin `Origin` header, and `Sec-Fetch-Site` must not be cross-site. Bodies must be JSON. Session cookies are `SameSite=Strict`. Rejections are logged as `csrf_rejected`. |
| Authentication | Passwords use scrypt (N=2^17, r=8, p=1) with a per-user salt, at least 12 characters, and common patterns rejected. A failed login returns the same message whether or not the account exists, and takes about the same time (a dummy hash is checked for unknown emails). Accounts lock for 15 minutes after 5 failures. |
| MFA | TOTP (RFC 6238), with secrets encrypted by AES-256-GCM. Each code can be used once (replay protected). A session waiting for the MFA code cannot reach any admin page or API. |
| Sessions | Random 256-bit token; only its SHA-256 hash is stored. The cookie is `HttpOnly`, `SameSite=Strict`, and `Secure` with a `__Host-` prefix in production. Timeouts: 60 minutes idle, 12 hours absolute. The token is rotated after MFA. All sessions are revoked when the password, role or MFA changes, or the user is deactivated. |
| Authorisation (RBAC) | Permissions are checked on the server in every admin page and API, and reloaded on every request. `proxy.ts` is only a first gate. Handlers see only enquiries assigned to them. Only a Super Admin can grant or modify Super Admin. The last Super Admin cannot be removed. |
| Account setup | No default password exists. The first Super Admin is created interactively with `npm run admin:create`. Further admins are invited with single-use links that expire (hash stored). |
| Rate limiting | Enquiries: 5 per 10 min per IP. Privacy requests: 3 per hour. Login: 10 per 15 min. Password forgot / reset, MFA, admin mutations and the public catalogue API are also limited. Once migration 008 is applied, the sign-in, MFA, password-reset and form limits are counted in MySQL and shared by every running copy of the site. Only keyed hashes are stored, never raw IP addresses. Before 008, and for the catalogue API and admin edits, limits are kept in memory per process. |
| Spam | Honeypot field, minimum time to fill the form, idempotency key, and duplicate-content check. |
| Uploads | Images only, identified by their content (magic bytes), not their name. SVG is refused. Maximum 4 MB, to fit Vercel's request limit. Stored under random names outside `public/`: in a private Vercel Blob store in production, or on disk in local development. Served only through `/media/[file]` with `nosniff`, a sandbox CSP and a strict file-name pattern (no path traversal). Alt text is required. |
| CSV export | Cells beginning with `= + - @` tab or CR are prefixed to stop spreadsheet formulas running. Exports need `enquiries.export` and are logged. |
| Secrets | Server-only modules (`server-only`). No secret uses a `NEXT_PUBLIC_` variable. `.env*` files are git-ignored. Separate database accounts for the app (data only) and for migrations (schema). TLS to MySQL. |
| Logging | `admin_activity_logs` records who changed what. `security_events` records logins, failures, lockouts, CSRF and permission denials, password and MFA changes, and invalid tokens. IPs are stored as keyed hashes. |
| Errors | Users see generic messages with a reference ID. Details stay in the server logs. |
| Dependencies | `npm run audit:deps` (run it before each release). |

## Not active: external configuration required

### Cloudflare WAF (NOT ACTIVE)

Cloudflare is not configured, so none of its protections are in place. When the domain is moved to Cloudflare:

1. Proxy the DNS records (orange cloud). Set SSL/TLS mode to **Full (strict)** with a valid origin certificate.
2. Turn on the **Managed Rules** (Cloudflare Managed Ruleset and OWASP Core Ruleset).
3. Add **Rate limiting rules** for `/api/enquiries`, `/api/privacy-requests` and `/api/admin/auth/*`.
   These are needed because the application's limits are kept per process.
4. Turn on **Bot Fight Mode** or Turnstile, which could later be added to the public forms.
5. Optionally restrict `/admin*` with Cloudflare Access or a country / IP allow-list.
6. Set `TRUSTED_IP_HEADER=CF-Connecting-IP`.
   Firewall the origin so that **only Cloudflare IP ranges** can reach it. Otherwise the header can be spoofed.
7. Record the configuration and the date in `SECURITY-PLAN.md`, and only then describe the WAF as active.

### Other production items

- **HTTPS**: certificate on the host or at Cloudflare. HSTS preload only after every subdomain serves HTTPS.
- **Managed MySQL**: TLS with a verified certificate (`DATABASE_SSL=true`), private network, and automated backups (see [BACKUP-RECOVERY.md](BACKUP-RECOVERY.md)).
- **SMTP**: configure it so password-reset emails and enquiry notifications are delivered.
- **Monitoring**:
  - point an uptime check at `/api/health`;
  - alert on `security_events` with severity `warning` or `critical`.
- **Rotate the development secrets**: never reuse values from `.env.local` in production.

## Known limitations

- **Rate limits**: shared through MySQL once migration 008 is applied. Without it they are in memory, reset on restart and counted per instance. The shared count uses a sliding-window estimate, accurate to about a request. On Vercel, `TRUSTED_IP_HEADER=x-forwarded-for` is required, or all visitors share one count.
- **No CAPTCHA**: the forms rely on honeypot, timing and rate limits. Add Turnstile if spam appears.
- **No offline MFA codes**: there are no recovery codes yet. A lost device needs an admin to reset MFA.
- **No malware scanning of uploads**: risk is reduced because only staff with `media.manage` can upload, and only image types are accepted.

## Reporting a vulnerability

Define a security contact address (see [SETUP-INPUTS.md](SETUP-INPUTS.md)) and publish it, for example in `/.well-known/security.txt`.
