# Deployment checklist

Nothing in this list has been done yet. Each step needs the owner's approval before it is carried out: no deployment, purchases, DNS changes or production configuration changes without it.

Detailed instructions already live in [SETUP.md](SETUP.md), [SECURITY.md](SECURITY.md), [BACKUP-RECOVERY.md](BACKUP-RECOVERY.md) and [SETUP-INPUTS.md](SETUP-INPUTS.md). This page is the order of work and the sign-off list.

## 1. Source control (GitHub)

- [ ] Create a **private** repository and push the project. The folder is not a git repository yet.
- [ ] Before the first commit, confirm `.gitignore` excludes `.env*.local`, `.env.production`, `/storage/`, `/database/local-setup.sql` and `*.pem` (it does today).
- [ ] Check that no secrets are in the history: search for `PASSWORD=`, `SECRET=` and `KEY=`.
- [ ] Protect the `main` branch and require pull requests.
- [ ] Optional: a CI workflow running `npm ci`, `npx tsc --noEmit`, `npx eslint .`, `npm test` and `npm run build`.

## 2. Domain and DNS

- [ ] Confirm the public domain for the Skills site and who controls the registrar account.
- [ ] Confirm the Learner Login URL (`https://learn.rulingmind.com`, which does not resolve yet) and the internships URL (`https://rulingmind.in`). Both are editable in Admin → Settings.
- [ ] Lower the DNS TTL a day before switching. Record the old records so the change can be rolled back.
- [ ] Add CAA records for the certificate authority you choose.

## 3. Hosting

The chosen host is **Vercel**. Step-by-step instructions: [DEPLOYMENT-VERCEL.md](DEPLOYMENT-VERCEL.md).

- [ ] Confirm the Vercel plan (Hobby is non-commercial only).
- [ ] Create a **private Vercel Blob** store for image uploads and connect it to Production. Vercel's disk is temporary; without Blob, uploads are refused.
- [ ] Apply migration **008** to the production database so rate limits are shared across Vercel's running copies.
- [ ] Turn on Deployment Protection for Preview deployments; give Preview no production secrets.
- [ ] Check the daily retention cron job (in `vercel.json`) after the first deployment.
- [ ] Health check: `/api/health`.

On a different host instead, run a long-lived Node.js ≥ 20.9 process (`npm run build`, then `npm start`) with persistent disk for `UPLOAD_DIR`, or Blob storage.

## 4. Production MySQL

- [ ] Use managed MySQL 8 with TLS and a verified certificate: `DATABASE_SSL=true`, plus `DATABASE_SSL_CA` if needed. `self-signed` is refused in production by design.
- [ ] Vercel's outgoing addresses change, so the database must accept internet connections: require TLS (`REQUIRE SSL`), use strong passwords, and allow-list fixed outgoing IPs only if your plan offers them.
- [ ] Create the two accounts (application and migrator) with the same split of privileges as in local setup.
- [ ] Run every database script against production with `--env <settings file outside the project>`. It never falls back to `.env.local` and asks you to type the database name first.
- [ ] Decide whether to start empty or **move the current local database** (pages, settings and the admin account with MFA). Moving it needs a backup, a restore rehearsal on staging, and owner approval.
- [ ] Run `npm run db:migrate` and `npm run db:status` with the migrator account, then the seed only on a fresh database.
- [ ] If starting fresh: create the first admin with `npm run admin:create` on the server, interactively, and enable MFA on first sign-in.

## 5. Cloudflare

Cloudflare is **not active**. Do not describe the WAF as active until these steps are done and recorded in `SECURITY-PLAN.md`; see [SECURITY.md](SECURITY.md#cloudflare-waf-not-active).

- [ ] Proxy the DNS records, and turn on the Managed Rules and OWASP rulesets.
- [ ] Add rate-limiting rules for `/api/enquiries`, `/api/privacy-requests` and `/api/admin/auth/*`.
- [ ] Optionally restrict `/admin*` with Cloudflare Access or an allow-list.
- [ ] Set `TRUSTED_IP_HEADER=CF-Connecting-IP`, and firewall the origin to Cloudflare IP ranges only.

## 6. SSL / HTTPS

- [ ] Set Cloudflare SSL mode to **Full (strict)**, with an origin certificate on the host (or the host's own certificate if Cloudflare is not used).
- [ ] The app sends HSTS. Submit for HSTS preload only after every subdomain serves HTTPS.
- [ ] The admin session cookie is `__Host-` prefixed and Secure, so it only works over HTTPS.

## 7. SMTP (email)

- [ ] Choose a transactional email provider, and verify the sending domain with SPF, DKIM and DMARC.
- [ ] Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` and `SMTP_FROM`.
- [ ] Set the enquiry notification address in Admin → Settings.
- [ ] Test the enquiry notification and the admin password reset on staging. Today SMTP is not configured, so neither email is sent.

## 8. Environment variables

Set every variable in `.env.example` in the host's secret store; never commit them.

- [ ] `NEXT_PUBLIC_SITE_URL`: the public https URL.
- [ ] `DATABASE_*` and `MIGRATION_DATABASE_*`: the production accounts.
- [ ] `APP_ENCRYPTION_KEY`, `IP_HASH_SECRET` and `CRON_SECRET`.
  - **Generate new values for production.** Never reuse the development ones.
  - Note: `APP_ENCRYPTION_KEY` encrypts MFA secrets. If the local database is moved to production, the key must move with it, or every admin must re-enrol MFA. Decide this before migrating.
- [ ] `TRUSTED_IP_HEADER`: `x-forwarded-for` on Vercel (required, or every visitor shares one rate-limit count). Revisit if Cloudflare is put in front.
- [ ] `SMTP_*`.
- [ ] `BLOB_READ_WRITE_TOKEN` (added by Vercel when the Blob store is connected). `UPLOAD_DIR` is not used on Vercel.
- [ ] `DATABASE_SSL_CA`: on Vercel, paste the certificate text, not a file path. `DATABASE_POOL_SIZE` is optional (default 5).
- [ ] Set every variable for **Production only**, not Preview.
- [ ] Do not set `TEST_DATABASE_NAME` in production.

## 9. Backup and recovery

- [ ] Turn on automated daily MySQL backups, with point-in-time recovery if the provider offers it. Keep them per the agreed retention.
- [ ] Back up `UPLOAD_DIR` together with the database.
- [ ] Rehearse a restore on staging before go-live, and record the RPO/RTO you agree ([BACKUP-RECOVERY.md](BACKUP-RECOVERY.md)).
- [ ] Decide what to do with the local pre-migration backup, `rulingmind_skills_before_migration_006_…sql`. It contains personal data and a password hash, so keep it encrypted or delete it once it is no longer needed.

## 10. Production security

- [ ] Rotate every development secret, and keep production credentials only in the host's secret store.
- [ ] Schedule the retention job daily: `POST /api/cron/retention` with `Authorization: Bearer $CRON_SECRET`.
- [ ] Set up an uptime check on `/api/health`, and alerting on `security_events` with severity `warning` or `critical`.
- [ ] Every admin account has MFA enabled, and there are no shared accounts.
- [ ] Run `npm audit` (0 known vulnerabilities at the time of writing) and keep dependencies updated.
- [ ] Have qualified legal review of the Privacy notice, Terms and DPDP processes before launch. The site makes no compliance claim.

## 11. Final testing (staging, then production)

- [ ] On staging: `npm run test:smoke`, a walkthrough of every public page at mobile, tablet and desktop, and every form submitted once and then deleted from staging.
- [ ] Admin: sign in with MFA; edit, preview and publish a page; publish the menu; check the role permissions.
- [ ] Check headers with securityheaders.com and Mozilla Observatory. Confirm there are no CSP violations or console errors.
- [ ] Production smoke test after the DNS switch: home, contact form (one real test enquiry, then close it), admin sign-in and `/api/health`.
- [ ] Keep a rollback plan: the previous DNS records and a database snapshot taken just before go-live.
