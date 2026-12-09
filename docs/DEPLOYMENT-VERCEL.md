# Deploying to Vercel

How to put RULINGMIND Skills live on Vercel (team **Rulingmind**, project **rulingmind-skills**, GitHub `Devianjali123/rulingmind-skills`, branch `main`).

**Nothing on this page has been done yet.** Each step that costs money, creates an online resource, changes a database or deploys the site needs the owner's approval first.

Related: [DEPLOYMENT-CHECKLIST.md](DEPLOYMENT-CHECKLIST.md) (sign-off list), [DATABASE.md](DATABASE.md), [SECURITY.md](SECURITY.md), [BACKUP-RECOVERY.md](BACKUP-RECOVERY.md).

## What the code already handles

| Area | How it works on Vercel |
|---|---|
| Framework | Next.js is detected automatically. Root directory `./`, build `next build`, install `npm install`; no overrides needed. |
| Region | `vercel.json` runs the site's server code in Mumbai (`bom1`). Put the database in or near Mumbai too. If the database ends up elsewhere, change `regions` to match. |
| Image uploads | Stored in a **private Vercel Blob** store when `BLOB_READ_WRITE_TOKEN` is set, and still served only through `/media/<name>` with the same security headers. Without a token, local development uses the disk (`UPLOAD_DIR`). **On Vercel without a token, uploads are refused** with a clear message, because Vercel's disk is temporary. Maximum size: **4 MB** (Vercel limits request bodies to 4.5 MB). |
| Daily clean-up | Vercel Cron calls `GET /api/cron/retention` every day at 21:30 UTC (03:00 IST) (`vercel.json`). Vercel sends `CRON_SECRET` automatically; without it the job refuses to run. Cron jobs run on production deployments only. |
| Database connections | At most `DATABASE_POOL_SIZE` (default 5) connections per running copy. Idle connections close after 30 s and are released before Vercel suspends a function. The TLS certificate can be pasted as text into `DATABASE_SSL_CA`. |
| Rate limits | Sign-in, MFA, password reset and the public forms are counted in MySQL (migration **008**), so every running copy shares one count. Without 008 they fall back to in-memory limits. Visitors' IPs are stored only as keyed hashes. |
| Sessions, MFA, roles | No change needed. In production the session cookie is `__Host-`, `Secure`, `HttpOnly`, `SameSite=Strict`. |

## Before you start: decisions and costs

1. **Vercel plan.** The Hobby plan is for non-commercial use only; a business website normally needs **Pro**. Check the Rulingmind team's plan.
2. **Hosted MySQL 8** (paid). Requirements:
   - real MySQL 8 (InnoDB, foreign keys, JSON);
   - TLS;
   - permission to create two accounts with different privileges;
   - a region in or near Mumbai.

   Candidates:
   - DigitalOcean Managed MySQL (check that Bangalore is offered);
   - AWS RDS for MySQL in Mumbai;
   - Aiven for MySQL (its free plan was retired in 2026).

   MySQL-*compatible* services (TiDB, PlanetScale/Vitess) are not recommended without extra testing.
3. **Vercel Blob.**
   - Hobby: free within its monthly limits; access stops if they are exceeded.
   - Pro: usage-based.

   Check current prices on Vercel's pricing page.
4. **Start with an empty production database** (recommended). The local database has only draft pages and no courses. Its admin MFA depends on the local `APP_ENCRYPTION_KEY`, which must **not** be reused in production.

## Step 1: Create the production database (after approval)

1. **Create a MySQL 8 instance** in or near Mumbai, with automatic backups turned on.
2. **Create the database** `rulingmind_skills` (character set `utf8mb4`, collation `utf8mb4_unicode_ci`).
3. **Create two accounts.** Use the provider's console, or SQL as the admin user, and give each its own long random password:

   ```sql
   CREATE USER 'rm_skills_app'@'%' IDENTIFIED BY '<long random password 1>' REQUIRE SSL;
   GRANT SELECT, INSERT, UPDATE, DELETE ON `rulingmind_skills`.* TO 'rm_skills_app'@'%';
   CREATE USER 'rm_skills_migrator'@'%' IDENTIFIED BY '<long random password 2>' REQUIRE SSL;
   GRANT ALL PRIVILEGES ON `rulingmind_skills`.* TO 'rm_skills_migrator'@'%';
   ```

   To generate a password: `node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"`.
4. **Network access.** Vercel's outgoing addresses change, so the database must accept connections from the internet. Protect it with TLS, strong passwords and the limited app account, unless your plan offers fixed outgoing IPs to allow-list.
5. **Connection limit.** Note the database's maximum connections. Keep `DATABASE_POOL_SIZE × the number of copies Vercel may run` well below it. Start with 5, or lower on small plans.
6. **Certificate.** If the provider uses its own certificate authority (CA), download its CA certificate (`.pem`).

## Step 2: Set up the database from your computer

1. **Create a settings file outside the project folder**, for example `C:\Users\LENOVO\rulingmind-secrets\production-db.env`. Never put it inside the project, and never name it `.env.local`, `.env` or `.env.production*`: Next.js loads files with those names automatically.

   ```ini
   DATABASE_HOST=<host from the provider>
   DATABASE_PORT=<port>
   DATABASE_NAME=rulingmind_skills
   DATABASE_USER=rm_skills_app
   DATABASE_PASSWORD=<password 1>
   MIGRATION_DATABASE_USER=rm_skills_migrator
   MIGRATION_DATABASE_PASSWORD=<password 2>
   DATABASE_SSL=true
   # Only if the provider uses its own CA: the path to its .pem file
   DATABASE_SSL_CA=C:\Users\LENOVO\rulingmind-secrets\ca.pem
   ```

2. **Run the scripts from the project folder.** With `--env`, only that file is used. Nothing falls back to `.env.local`, and a missing value stops the script. Each script prints the target database first and asks you to **type the database name** before changing anything.

   ```powershell
   $envFile = "C:\Users\LENOVO\rulingmind-secrets\production-db.env"
   npm run db:migrate -- --env $envFile --status   # read-only: lists 001–008 as pending
   npm run db:migrate -- --env $envFile            # applies 001–008
   npm run db:seed    -- --env $envFile            # roles, permissions, setting keys, built-in pages
   npm run admin:create -- --env $envFile          # first Super Admin (password typed, hidden)
   ```

   Running these against the production database applies migrations 007 and 008 **there only**. Your local database is not touched.
3. **Check the result.** Confirm `--status` shows every migration as `applied`.

## Step 3: Create the image store

In Vercel, open **Rulingmind → Storage → Create → Blob**:
1. Choose **Private** access.
2. Pick a region near Mumbai if offered.
3. Connect the store to **rulingmind-skills** for the **Production** environment only.

Vercel then adds `BLOB_READ_WRITE_TOKEN` to the project automatically.

## Step 4: Environment variables

Open **Project → Settings → Environment Variables**. Tick **Production only**, not Preview or Development, so test deployments can never reach the live database.

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | The live address, e.g. `https://skills.rulingmind.com` (the `.vercel.app` address until the domain is connected). |
| `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME` | From the provider. |
| `DATABASE_USER`, `DATABASE_PASSWORD` | The **app** account (`rm_skills_app`), never the migrator. |
| `DATABASE_SSL` | `true` |
| `DATABASE_SSL_CA` | Only if the provider uses its own CA: paste the **certificate text** (`-----BEGIN CERTIFICATE-----` …). A file path does not work on Vercel. |
| `DATABASE_POOL_SIZE` | Optional, default `5` (1–20). |
| `APP_ENCRYPTION_KEY` | **New** value: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. Encrypts MFA secrets; changing it later forces every admin to set up MFA again. |
| `IP_HASH_SECRET` | **New** random value (same command). |
| `CRON_SECRET` | **New** random value, at least 16 characters. |
| `TRUSTED_IP_HEADER` | `x-forwarded-for` (Vercel sets it from the real connection and overwrites any value a visitor sends). **Required:** without it every visitor shares one rate-limit count. |
| `SMTP_HOST`, `SMTP_PORT` (587), `SMTP_SECURE` (`false` for 587), `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Email for password resets and enquiry alerts. |
| `BLOB_READ_WRITE_TOKEN` | Added by step 3. |

**Do not add these:**
- `MIGRATION_DATABASE_*`: only used from your computer.
- `TEST_DATABASE_NAME`
- `UPLOAD_DIR`
- `NEXT_PUBLIC_API_BASE_URL`: the default `/api` is correct.

**Never copy a value from `.env.local`.**

If Cloudflare is later put in front of Vercel, revisit `TRUSTED_IP_HEADER`. Behind Cloudflare, `x-forwarded-for` holds Cloudflare's address, not the visitor's. Switching to `cf-connecting-ip` is only safe if direct access to the `.vercel.app` address is blocked.

## Step 5: Project settings

- **Deployment Protection:** turn on Vercel Authentication for **Preview** deployments, so test builds are not public.
- **Git:** every push to `main` deploys to production. Until you are ready, you can disconnect automatic deployments, or push only when you intend to deploy.
- **Functions region:** comes from `vercel.json` (`bom1`). Check **Settings → Functions** after the first deployment.
- **Node.js version:** the default (20.9 or later) is fine.

## Step 6: Deploy and check (after approval)

1. **Click Deploy.** Wait for the build to finish, then open the deployment.
2. **Check `/api/health`.** It should show `{"status":"ok","database":"up"}`.
3. **Admin, MFA and roles:**
   - sign in at `/admin/login` with the Super Admin from step 2;
   - set up MFA under **My Account**;
   - sign out and back in with an MFA code;
   - create a Content Editor account and confirm it cannot open Settings or Navigation.
4. **Content:** edit a page, save a draft, preview it, submit it for approval, approve it and publish it. Then check the public page.
5. **Images:** upload a JPEG, PNG or WebP image under 4 MB, use it as a page's hero image and check that it shows. Then delete a test image you have not used.
6. **Email and forms:**
   - submit the enquiry form and check that the alert email arrives;
   - try **Forgot password** and check that the email arrives.
7. **Rate limits:** after 10 wrong sign-in attempts, the 11th gets "Too many requests". Wait 15 minutes, or remove the test rows, before continuing.
8. **Daily job:** in **Project → Settings → Cron Jobs**, run the retention job once and check its log shows status 200.

## Step 7: Domain

Under **Project → Settings → Domains**:
1. Add the domain.
2. Create the DNS records Vercel shows at your DNS provider.
3. Update `NEXT_PUBLIC_SITE_URL`, then redeploy.

HSTS (production only) includes subdomains, so every subdomain of the domain, including `learn.rulingmind.com`, must serve HTTPS.

## Day-to-day operations

- **Logs:** Project → Logs, which includes the cron runs.
- **Backups:**
  - turn on the database provider's automatic backups and test a restore (see [BACKUP-RECOVERY.md](BACKUP-RECOVERY.md));
  - Blob files are not backed up by the site.
- **New migrations:**
  1. test them on the test database;
  2. back up production;
  3. run `npm run db:migrate -- --env <file>`;
  4. deploy.

  The code detects 007 and 008 automatically, so it can be deployed before or after them.
- **Rotating secrets:** change the value in Vercel, then redeploy. Rotating `APP_ENCRYPTION_KEY` makes stored MFA secrets unreadable, so every admin must set up MFA again.
- **Rollback:** Project → Deployments → an earlier deployment → **Promote to Production**. Database migrations are not rolled back automatically.

## Known limits

- **Images:** at most 4 MB each. Existing local images are not moved; upload them again in production.
- **Daily job timing:** on the Hobby plan it runs once a day, at some point within the scheduled hour.
- **Image optimisation:** `next/image` resizing counts toward Vercel usage.
- **Rate-limit timing:** shared limits use a sliding-window estimate, so they can differ by a request or two from the exact count. The account lockout (5 wrong passwords, then 15 minutes) is separate and exact.
- **Cloudflare WAF:** not active until it is configured.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Pages say content is unavailable; `/api/health` shows `database: down` | Wrong `DATABASE_*` values, TLS/CA problem, or the database does not accept connections from Vercel. Check Project → Logs. |
| "Image storage is not set up yet" when uploading | No Blob store connected to Production (step 3). |
| "Images must be 4 MB or smaller" | Resize the image before uploading. |
| Everyone gets "Too many requests" quickly | `TRUSTED_IP_HEADER` is missing. |
| Cron log shows 503 `not_configured` / 401 | `CRON_SECRET` missing, or changed without redeploying. |
| `Too many connections` from MySQL | Lower `DATABASE_POOL_SIZE` or move to a larger database plan. |
