# API

All endpoints are Next.js Route Handlers under `app/api`. They behave the same way throughout:

- **Responses**:
  - Success: `{ "ok": true, "data": … }`.
  - Error: `{ "ok": false, "error": { "code", "message", "details?" } }`.
  - Validation errors are `400`, with `details` mapping field paths to messages.
  - Unexpected errors are `500` with a reference ID, which is also logged on the server.
  - All responses carry `Cache-Control: no-store`.
- **Request bodies**: JSON only (`Content-Type: application/json`), with a size limit per route. Media upload is the one exception (multipart).
- **State-changing requests** must come from the site's own origin. The `Origin` header and `Sec-Fetch-Site` are checked, and a cross-origin request gets `403`.
- **Rate limits** return `429` with `Retry-After`.

## Public

| Method & path | Purpose | Limit |
|---|---|---|
| `POST /api/enquiries` | Learner / corporate / college / general enquiry (`formType` decides the schema) | 5 per 10 min per IP |
| `POST /api/privacy-requests` | Access, correction, erasure, consent withdrawal, grievance, nomination | 3 per hour per IP |
| `GET /api/courses?q=&category=&level=&format=&availability=&page=` | Live catalogue (JSON) | 120 per min per IP |
| `GET /api/health` | Liveness and database reachability (no internal details) | — |
| `POST /api/cron/retention` | Retention job. Needs `Authorization: Bearer <CRON_SECRET>`, compared in constant time | — |
| `GET /media/{file}` | Uploaded images: random file names only, `nosniff` and a sandbox CSP | — |

How enquiries are handled:

- `submissionKey` (a UUID created by the form) makes resubmission idempotent: the same key returns the original reference with `200` and `duplicate: true`.
- Identical content within 24 hours is also treated as a duplicate.
- A filled honeypot field marks the enquiry as spam, and a very fast submission flags it as suspected spam.

## Admin (`/api/admin/*`)

Every admin route needs:

- a valid session cookie (`__Host-rm_admin` in production);
- completed MFA, if the account uses it;
- the permission shown below, checked on the server on every request;
- a same-origin request.

Mutations are limited to 120 per minute per user. Responses: `401` for no session, `403` for a missing permission or a cross-origin request.

| Method & path | Permission |
|---|---|
| `POST auth/login` · `POST auth/logout` · `POST auth/mfa` | Public, login rate limited (10 per 15 min per IP; account lockout after 5 failures for 15 min) |
| `POST auth/password/forgot` · `POST auth/password/reset` | Public, rate limited. "Forgot" always gives the same answer |
| `POST account/password` · `POST account/mfa` (`begin` / `confirm` / `disable`) | Signed in |
| `POST content/{course\|article}` | `content.edit` |
| `PUT content/{course\|article\|page}/{id}` | `content.edit` or `content.approve` (the workflow decides: direct edit, reset to draft, or proposed revision) |
| `POST content/{type}/{id}/workflow` `{action, publishAt?, comment?}` | Depends on the action (see the admin guide) |
| `POST revisions/{id}` `{decision, comment?}` | `content.approve` |
| `POST categories` · `PUT/DELETE categories/{id}` | `categories.manage` |
| `PUT navigation` | `navigation.manage` |
| `PUT settings` `{values}` | `settings.content` or `settings.manage`, depending on the settings group |
| `POST media` (multipart) · `PATCH/DELETE media/{id}` | `media.manage` |
| `PATCH enquiries/{id}` `{status?, assignedTo?}` | `enquiries.update`. Assigning also needs `enquiries.assign`. Handlers see only enquiries assigned to them |
| `POST enquiries/{id}/notes` | `enquiries.update` |
| `GET enquiries/export?type=&status=&assigned=&q=&from=&to=` | `enquiries.export`. Returns CSV that is safe against formula injection; every export is logged |
| `PATCH privacy-requests/{id}` · `POST privacy-requests/{id}/actions` · `GET privacy-requests/{id}/export` | `privacy.manage`. Actions need the requester's email typed again to confirm |
| `POST users` · `PATCH users/{id}` · `POST users/{id}/link` | `users.manage`. Only a Super Admin can manage Super Admins |
| `POST roles` · `PUT/DELETE roles/{id}` | `roles.manage` |
| `POST maintenance/retention` | `maintenance.run` |

Paths in the table are relative to `/api/admin/`.
