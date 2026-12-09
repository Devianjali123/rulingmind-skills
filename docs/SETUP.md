# Setup

## Requirements

- Node.js 20.9 or later, npm
- MySQL 8.0 or later (InnoDB, utf8mb4)

## Local development

1. **Install packages**: `npm install`
2. **Create the database and accounts**: `npm run db:setup-local`
   - Writes `.env.local` with generated passwords and secrets. The file is git-ignored.
   - Writes `database/local-setup.sql`, which creates the `rulingmind_skills` and
     `rulingmind_skills_test` databases and two accounts:
     - `rm_skills_app`: data only (SELECT, INSERT, UPDATE, DELETE). The website uses this account.
     - `rm_skills_migrator`: schema changes. Used only by migrations and seeds.
   - Run it once as MySQL root: `mysql -u root -p -e "source database/local-setup.sql"`
   - **Then delete `database/local-setup.sql`.** It contains the generated passwords.
3. **Create tables**: `npm run db:migrate` (check with `npm run db:status`)
4. **Load reference data**: `npm run db:seed` (roles, permissions, settings and page records; safe to re-run)
5. **Create the first Super Admin**: `npm run admin:create`
   - You are asked for an email, a name and a password (at least 12 characters, typed hidden).
   - No default password exists anywhere in the code.
   - The script refuses to run if an active Super Admin already exists. Add further admins from **Admin → Administrators**.
6. **Start**: `npm run dev`, then open <http://localhost:3000>. The admin is at <http://localhost:3000/admin>.
7. **Sign in, then enable MFA** under *My account*.

MySQL 8 uses `caching_sha2_password`, which needs an encrypted connection.
Locally, `DATABASE_SSL=self-signed` encrypts without verifying MySQL's
self-signed certificate. This mode is refused when `NODE_ENV=production`.

So with the local `.env.local`, `npm run build` logs
`DATABASE_SSL="self-signed" is not allowed in production` while prerendering
and uses default settings. Likewise, `npm start` cannot reach the local
database. This is intentional. Use `npm run dev` locally, or give MySQL a
certificate that can be verified (`DATABASE_SSL=true` + `DATABASE_SSL_CA`) to
run the production build against it.

## Tests

```bash
npm test                    # unit tests
npm run test:integration    # uses TEST_DATABASE_NAME only (must end in _test); migrate it first:
                            #   DATABASE_NAME=rulingmind_skills_test npm run db:migrate && … db:seed
npm run test:smoke          # BASE_URL=http://localhost:3000; optional SMOKE_ADMIN_EMAIL/PASSWORD for a TEST admin
npm run verify              # lint + typecheck + unit tests + production build
```

The smoke test's admin section enables and then disables MFA on the account
it signs in with. Run it only against a test database, using a throwaway Super Admin.

## Production deployment (checklist)

1. **Node.js server**: any host that runs `npm run build` then `npm start`, behind HTTPS.
2. **Managed MySQL 8 with TLS**:
   - Set `DATABASE_SSL=true`, plus `DATABASE_SSL_CA` if the CA is private.
   - Create the two accounts with the same split of privileges as `local-setup.sql`.
3. **Secrets**: set every variable in `.env.example` in the host's secret store.
   - Generate new values for `APP_ENCRYPTION_KEY`, `IP_HASH_SECRET` and `CRON_SECRET`; never reuse the development ones.
   - Set `NEXT_PUBLIC_SITE_URL` to the public https URL.
4. **Run migrations and seeds**: `npm run db:migrate && npm run db:seed`, using the migrator account.
5. **First admin**: run `npm run admin:create` on the server, interactively.
6. **Uploads**: `UPLOAD_DIR` must be on persistent storage and included in backups.
   - If you run several instances, use shared storage.
7. **Retention job**: schedule a daily `POST /api/cron/retention` with the header `Authorization: Bearer $CRON_SECRET`.
8. **SMTP**: set the `SMTP_*` variables so password resets and enquiry notifications are delivered.
9. **Proxy and Cloudflare**: if the site is behind Cloudflare, set `TRUSTED_IP_HEADER=CF-Connecting-IP` and follow [SECURITY.md](SECURITY.md).
10. **After go-live**:
    - Check the headers with securityheaders.com and Mozilla Observatory.
    - Run `npm run test:smoke` against a staging copy.
    - Run `npm run audit:deps`.

### Limitations to know

- **Rate limits are kept in memory, per server process.**
  - Running several instances multiplies the limits.
  - Fix with Cloudflare rate-limiting rules or a shared store (for example Redis).
- **Sessions and data live in MySQL**, so instances can scale horizontally.
