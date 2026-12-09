# Database

MySQL 8, InnoDB, `utf8mb4_unicode_ci`. Times are stored in **UTC**: each connection sets `time_zone = '+00:00'`.

Migrations are plain SQL files in `database/migrations/`, applied in order by
`npm run db:migrate`. Each applied file is recorded in `schema_migrations`
with a checksum, and the script refuses to continue if an applied file has
since been edited. To change the schema, add a new file; never edit an applied one.

| Migration | Tables |
|---|---|
| `001_auth_rbac.sql` | `roles`, `permissions`, `role_permissions`, `admin_users`, `admin_user_roles`, `sessions`, `password_reset_tokens` |
| `002_content.sql` | `media_assets`, `course_categories`, `pages`, `page_sections`, `courses`, `course_modules`, `articles`, `content_revisions` |
| `003_enquiries_privacy.sql` | `enquiries`, `enquiry_notes`, `data_requests`, `consent_records` |
| `004_logs_settings.sql` | `admin_activity_logs`, `security_events`, `site_settings` |
| `005_mfa_replay.sql` | adds `admin_users.mfa_last_step` (one-time use of MFA codes) |
| `006_cms_blocks_navigation_enquiry_followup.sql` | additive only, see below |
| `007_cms_site_chrome.sql` | additive only: `pages.hero_eyebrow`, `hero_secondary_label`, `hero_secondary_href`; `courses.sort_order`; header/footer setting keys (`INSERT IGNORE`) |
| `008_shared_rate_limits.sql` | additive only: new table `rate_limit_hits`, see below |

### 006: CMS sections, custom pages, navigation drafts, enquiry follow-up

Additive: no table is dropped, no column is removed, and no existing row is changed except where noted.

- `page_sections`: new columns `section_type` (default `text`), `eyebrow`, `background` (default `auto`) and `content` (JSON: items, layout, form choice and similar). Existing sections become `text` sections with the same heading, body, image and button.
- `pages`: new column `page_kind` (`system`, the default for all existing rows, or `custom`) plus index `idx_pages_kind`. Two built-in rows are inserted if missing (`INSERT IGNORE`): `course-detail` and `insight-detail`, which hold the shared sections shown on every course and article page.
- `enquiries.status`: the ENUM gains `contacted` and `converted`. `responded` is kept so existing records stay valid. New column `follow_up_at` (DATE) plus index `idx_enquiries_follow_up`.
- `site_settings`: four keys are inserted if missing: `navigation.draft` (unpublished menu; `navigation.main` remains the live menu), `contact.map_query`, `contact.map_enabled` (`false`) and `links.lms_unavailable_message`. All start empty or off.

### 008: Shared rate limits

Additive: creates one new table (`CREATE TABLE IF NOT EXISTS`); nothing else is changed.

- `rate_limit_hits (bucket, key_hash, window_start, hits, updated_at)`, primary key `(bucket, key_hash, window_start)`, index on `window_start`.
- Holds counts per time window for sign-in, MFA, password reset and the public forms, so every running copy of the site shares one count (needed on Vercel). The window is the policy's period: 10, 15 or 60 minutes.
- `key_hash` is a keyed HMAC of the limited value (an IP address or admin id), never the raw value.
- The daily retention job deletes rows older than two days.
- Until 008 is applied, the code detects the missing table and keeps using in-memory limits.

The migration tool also creates `schema_migrations`.

### Which database a script changes

`db:migrate`, `db:seed` and `admin:create` print the target (`user@host:port/database` and TLS mode) before doing anything.

- **Local development** (no options): settings come from `.env.local`, then `.env`. Variables already set in the shell win, e.g. `DATABASE_NAME=rulingmind_skills_test npm run db:migrate`.
- **Production or any other server**: add `--env <file>`, e.g. `npm run db:migrate -- --env "C:\…\production-db.env"`.
  - Only that file supplies database settings; nothing falls back to `.env.local`.
  - `DATABASE_HOST`, `DATABASE_NAME`, `DATABASE_USER` and `DATABASE_SSL=true` must be in the file.
  - You must type the database name to continue, or pass `--confirm=<name>`.
- **Non-local host:** a change to a database that isn't on this computer always needs that confirmation. `--status` is read-only and doesn't ask.

See [DEPLOYMENT-VERCEL.md](DEPLOYMENT-VERCEL.md).

## Seeds (`npm run db:seed`, idempotent)

| Seed | Content |
|---|---|
| `001_roles_permissions.sql` | 21 permissions and 5 system roles with default grants. `INSERT IGNORE` never removes grants added later. |
| `002_site_settings.sql` | 27 setting keys. Business values (contact, legal, grievance) are left **empty** on purpose. |
| `003_pages.sql` | Draft records for the 10 fixed pages. Each page shows its built-in text until a CMS version is published. |

No courses, articles, fees or people are seeded.

## Key design points

- **Content workflow columns** (`courses`, `articles`, `pages`):
  - `status`: draft, in_review, approved, scheduled, published or archived.
  - `publish_at`, `submitted_by/at`, `approved_by/at`, `review_comment`, `owner_id`, `next_review_date`.
- **Live content** is `status = 'published'`, or `status = 'scheduled' AND publish_at <= UTC_TIMESTAMP()`.
- **`content_revisions`** holds proposed changes to live content.
  - Stored fields: JSON `data`, `changed_fields` and `sensitive_fields`.
  - Status: pending, approved, rejected or superseded.
- **Enquiry duplicate protection**:
  - `submission_key` is UNIQUE, so the same form submitted twice returns the original reference.
  - `content_hash` catches identical content within 24 hours.
  - `ip_hash` is a keyed HMAC, not the raw IP.
- **`consent_records`**:
  - One row per purpose (`enquiry_response`, `marketing`), with `notice_version`, timestamps and `withdrawn_at` / `withdrawal_method`.
  - `email_hash` is kept after erasure as evidence.
- **Secrets are never stored in plain text**:
  - `sessions.token_hash` and `password_reset_tokens.token_hash` are SHA-256 hashes; the cookie and link hold the raw token.
  - Passwords are scrypt hashes.
  - MFA secrets are AES-256-GCM encrypted with `APP_ENCRYPTION_KEY`.

## Accounts and privileges

| Account | Privileges | Used by |
|---|---|---|
| `rm_skills_app` | SELECT, INSERT, UPDATE, DELETE on the app database | Website and admin |
| `rm_skills_migrator` | Full DDL on the app database | `db:migrate`, `db:seed` only |

## Test database

`rulingmind_skills_test` has the same schema.

- **Migrate and seed it**: `DATABASE_NAME=rulingmind_skills_test npm run db:migrate` (then the same for `db:seed`).
- **Integration tests** delete their own rows but keep the reference data.
  - They refuse to run against any database whose name does not end in `_test`.
