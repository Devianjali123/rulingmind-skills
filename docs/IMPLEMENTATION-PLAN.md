# RULINGMIND Skills — Implementation Plan (Release 1)

Primary specification: *RULINGMIND Skills Website Developer Handoff v1.0*
plus the owner's development brief (Dec 2026).

## Guiding rules

- Publish only verified business information. The site ships with **no**
  courses, fees, trainers, testimonials, partners or accreditations. All such
  content is entered by staff in the admin and must pass approval.
- Where the handoff provides *suggested draft copy* (home hero, For Business,
  For Colleges, About), it is used as default text and is editable in the CMS.
  The business owner must approve it before launch.
- Empty states are shown instead of placeholder data ("No programmes are
  published yet").
- Secrets live only in server-side environment variables.

## Stages

| # | Stage | Output |
|---|---|---|
| 1 | Inspect existing project | Starter homepage, Navbar, Hero, Footer, Button preserved and re-branded |
| 2 | Plan | This document |
| 3 | Public site | 12 public routes, shared components, SEO, 404 |
| 4 | Database | `database/migrations/*.sql`, seeds, migration runner |
| 5 | Backend APIs | Public enquiry / privacy-request APIs, admin APIs, central error handling |
| 6 | Auth & RBAC | Sessions, scrypt hashing, lockout, TOTP MFA, password reset, roles & permissions |
| 7 | Admin dashboard | `/admin/*` screens for content, enquiries, users, roles, settings, audit |
| 8 | Data wiring | Catalogue, detail pages, insights and CMS pages read from MySQL |
| 9 | Privacy & security | Consent records, privacy requests, retention job, CSP, rate limiting, CSRF/origin checks, upload validation, security event log |
| 10 | Verification | Unit + integration tests, lint, type check, production build, smoke tests |

## Architecture summary

```
Browser ──► proxy.ts (CSP nonce, admin redirect) ──► App Router
              │
              ├─ app/page.tsx, app/(site)/*     public Server Components
              ├─ app/admin/*                    admin Server Components (session + permission guard)
              └─ app/api/*                      Route Handlers (validation → services → MySQL)
                                                     │
services/*.ts (server-only data access) ──► lib/db (mysql2 pool, parameterised queries)
```

- **Validation**: Zod schemas in `lib/validation/` shared by client forms and
  route handlers.
- **Auth**: database-backed sessions (token hash stored, HttpOnly cookie),
  scrypt password hashing, account lockout, optional TOTP MFA.
- **RBAC**: `roles`, `permissions`, `role_permissions`,
  `admin_user_roles`. Checked in every admin page and API route.
- **Workflow**: Draft → In review → Approved → Scheduled/Published →
  Archived. Edits to live content become *revisions* that need approval.

## Out of scope for release 1 (per handoff)

Payments/checkout, learner accounts, SSO with Learn, certificates, internship
applications (linked externally), analytics provider integration (placeholder
settings only), CRM integration.

See `docs/SETUP-INPUTS.md` for everything the business must supply.
