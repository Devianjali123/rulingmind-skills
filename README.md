# RULINGMIND Skills

Website, course catalogue, enquiry system and administration area for
**RULINGMIND Skills** — part of RULINGMIND, *Building Intelligent Businesses*.

Built with **Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · MySQL 8**.

## Quick start (local)

Requirements: Node.js 20.9+, MySQL 8.0+.

```bash
npm install
npm run db:setup-local        # writes .env.local + database/local-setup.sql (run that file once as MySQL root, then delete it)
npm run db:migrate            # create tables
npm run db:seed               # roles, permissions, settings, page records
npm run admin:create          # first Super Admin (prompts for a password; nothing is hard-coded)
npm run dev                   # http://localhost:3000   admin: http://localhost:3000/admin
```

Full instructions: [docs/SETUP.md](docs/SETUP.md).

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Develop, build, serve the production build |
| `npm run lint` / `typecheck` | ESLint, TypeScript |
| `npm test` | Unit tests (no database) |
| `npm run test:integration` | Service tests against the `*_test` database |
| `npm run test:smoke` | End-to-end checks against a running server (`BASE_URL=…`) |
| `npm run db:migrate` / `db:status` / `db:seed` | Database migrations and reference data |
| `npm run admin:create` | Create the first Super Admin safely |
| `npm run audit:deps` | Check production dependencies for known vulnerabilities |
| `npm run verify` | lint + typecheck + unit tests + build |

## Project structure

```
app/(site)/         Public pages (courses, corporate, colleges, insights, contact, privacy, terms…)
app/page.tsx        Homepage
app/admin/          Admin: (auth) sign-in/reset pages, (protected) dashboard and management pages
app/api/            Route handlers: public (enquiries, privacy-requests, courses, health, cron) and /api/admin/*
app/media/[file]    Serves uploaded images with restrictive headers
components/         Site, ui/, courses/, forms/ and admin/ components
lib/                db/, auth/, security/, validation/, content/ (workflow, rich text), env, api helpers
services/           Server-only business logic (catalogue, enquiries, privacy, content store, users…)
database/           migrations/, seeds/, scripts/ (migrate, seed, setup-local, create-super-admin)
tests/              unit/, integration/, smoke/
docs/               Setup, database, API, admin guide, security, privacy, backup, inputs needed
proxy.ts            Per-request CSP nonce + admin cookie gate (Next.js 16 "proxy")
```

## Documentation

- [Setup](docs/SETUP.md) · [Database](docs/DATABASE.md) · [API](docs/API.md) · [Admin guide](docs/ADMIN-GUIDE.md)
- [Security](docs/SECURITY.md) · [Privacy / DPDP](docs/PRIVACY-DPDP.md) · [Backup & recovery](docs/BACKUP-RECOVERY.md)
- [Business inputs still needed](docs/SETUP-INPUTS.md) · [Security plan & tracker](SECURITY-PLAN.md)
- [Deploying to Vercel](docs/DEPLOYMENT-VERCEL.md) · [Deployment checklist](docs/DEPLOYMENT-CHECKLIST.md)

## Important

- No courses, fees, trainers, testimonials, partnerships or accreditations are
  included. All programme content is entered and approved in the admin.
- The privacy notice and terms pages are **drafts** pending qualified legal review.
- Cloudflare WAF is **not** active until it is configured (see docs/SECURITY.md).
