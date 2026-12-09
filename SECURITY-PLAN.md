# RulingMind Skills — Security & Privacy Plan

> **Status: PARTLY IMPLEMENTED (application code).** Application-level
> controls are implemented and tested locally — see the tracker (Section 13)
> and [docs/SECURITY.md](docs/SECURITY.md). Anything marked Planned, Pending or
> "not verified in production" is **not active**. Nothing in this document should be
> presented to users, regulators or partners as an existing protection until
> it has been implemented **and** verified.

| Field | Value |
|---|---|
| Version | 0.2 (application build) |
| Last updated | 2026-12-07 |
| Owner | _To be assigned_ |
| Legal review | _Pending — this plan is not legal advice_ |

---

## 1. Scope

This plan covers the RulingMind Skills website (Next.js frontend, the planned
API layer and the planned MySQL database). It does **not** cover
RulingMind Technologies systems.

Personal data we expect to process once the backend exists:

| Category | Examples | Purpose |
|---|---|---|
| Identity & contact | Name, email, phone | Account, enrolment, communication |
| Account | Password hash, login history | Authentication, security |
| Learning records | Courses, progress, assessments, certificates | Service delivery |
| Payment metadata | Transaction ID, status (no card data stored by us) | Billing, via a PCI-DSS compliant gateway |
| Technical | IP address, device/browser, logs | Security, fraud prevention |
| Enquiries | Contact-form messages, grievances | Support, grievance redressal |

**Data minimisation rule:** collect a field only if it serves a documented
purpose above.

---

## 2. India DPDP Act 2023 & DPDP Rules

Applicable law: the **Digital Personal Data Protection Act, 2023** and the
**Digital Personal Data Protection Rules, 2025** (notified November 2025, with
obligations phased in over a transition period). Exact commencement dates for
each obligation must be **confirmed with legal counsel** and tracked here.

Our role: **Data Fiduciary** (we decide the purpose and means of processing).
Vendors such as hosting, email and payment providers are **Data Processors**,
bound by written contracts.

Planned compliance actions:

1. Map every personal-data field to a lawful basis (consent or a listed
   "legitimate use" under Section 7).
2. Give a clear, itemised **notice** before or at the time consent is requested
   (Section 5), in clear and plain language, with an option to read it in
   English or any language in the Eighth Schedule to the Constitution.
3. Apply **reasonable security safeguards** to prevent personal data breaches
   (Section 8(5)).
4. **Breach notification:** inform the Data Protection Board of India and
   affected Data Principals of a personal data breach, in the form and time
   required by the Rules. Maintain a written incident-response runbook.
5. **Children's data:** obtain verifiable parental consent for users under 18;
   no tracking, behavioural monitoring or targeted advertising directed at
   children (Section 9). Add an age gate at sign-up.
6. Process data only through processors under contract (Section 8(2)).
7. Publish the business contact details of a person who can answer questions
   about data processing (Section 8(9)).
8. Re-assess whether we could be notified as a **Significant Data Fiduciary**
   as volumes grow (DPO, DPIA, audits).

---

## 3. Privacy Policy & Consent Management

### Privacy policy (planned page: `/privacy`)
- What data we collect, why, the lawful basis, and retention period.
- Processors/categories of recipients, and any cross-border transfers.
- How to exercise rights (Section 6 of this plan) and how to complain to the
  Data Protection Board.
- Grievance officer contact details.
- Version number and "last updated" date; material changes are notified.

### Consent management
- Consent must be **free, specific, informed, unconditional and unambiguous,
  given by clear affirmative action**. No pre-ticked boxes.
- Separate, **unbundled** consent per purpose (e.g. service delivery vs.
  marketing emails vs. non-essential cookies).
- **Withdrawal as easy as giving consent** — a "Privacy settings" page and
  one-click unsubscribe.
- **Consent log** (planned DB table): user ID, purpose, notice version,
  timestamp, method, IP, withdrawal timestamp. Immutable / append-only.
- Cookie banner: only strictly necessary cookies load until the user opts in.
- Evaluate integration with registered **Consent Managers** once that
  framework is operational.

---

## 4. Personal Data Protection

- **Encryption in transit:** TLS 1.2+ everywhere (see Section 12).
- **Encryption at rest:** encrypted database storage and backups; field-level
  encryption for sensitive fields (e.g. phone numbers) where appropriate.
- **Passwords:** never stored in plaintext; hash with Argon2id (or bcrypt with
  cost ≥ 12).
- **Access control:** least privilege, role-based access for staff, MFA for
  all admin accounts, quarterly access reviews.
- **Secrets:** environment variables / secret manager only; never in Git.
  `.env*` is git-ignored; only `.env.example` (no real values) is committed.
- **Logging:** no passwords, tokens or full personal data in logs; mask emails
  and phone numbers. Logs are retained for a defined period (Section 5).
- **Vendors:** written data-processing agreements; security review before
  onboarding.
- **Dependency hygiene:** `npm audit` in CI, Dependabot/Renovate, pinned
  lockfile.

---

## 5. Data Retention & Deletion

| Data | Planned retention | Action at end |
|---|---|---|
| Active account data | While account is active | — |
| Inactive accounts | Per DPDP Rules for the relevant class of fiduciary; prior notice to user before erasure | Erase or anonymise |
| Learning records / certificates | Duration needed to verify certificates (to be defined) | Erase or anonymise |
| Contact-form enquiries | 12 months after closure (proposed) | Delete |
| Security & access logs | Minimum period required by the Rules (currently one year for traffic/processing logs) | Delete |
| Consent records | Lifetime of account + limitation period (to be confirmed) | Delete |
| Financial records | As required by tax/accounting law | Delete |

Planned mechanisms:
- Scheduled deletion job with audit trail.
- **Notify the user** before erasure due to inactivity, as the Rules require.
- Erasure also propagated to processors and backups (backups expire on a
  rolling schedule).
- Where law requires retention, restrict processing instead of deleting.

---

## 6. User Rights (Data Principal Rights)

Planned self-service in a "My Data" area plus an email route:

| Right (DPDP Act) | Implementation plan |
|---|---|
| Access information (s.11) | Summary of data processed, purposes and recipients |
| Correction, completion, updating (s.12) | Editable profile + request form |
| Erasure (s.12) | "Delete my account" with confirmation |
| Grievance redressal (s.13) | See Section 7 |
| Nominate another person (s.14) | Nominee field in account settings |
| Withdraw consent (s.6) | Privacy settings toggles |

- Identity verification before acting on a request.
- Requests tracked with a ticket ID and due date.

---

## 7. Grievance Handling

- Published **Grievance Officer / contact person** name, email and address on
  the privacy page and in the footer.
- Grievance form → ticket with acknowledgement.
- Respond within the period prescribed by the Rules (currently up to 90 days
  maximum); target internal SLA: much shorter (e.g. 30 days).
- Escalation path to the **Data Protection Board of India** clearly stated.
- Quarterly review of grievance trends.

---

## 8. Cloudflare Web Application Firewall (WAF)

Planned configuration (to be applied when the domain is onboarded):
- Proxy DNS through Cloudflare (orange-cloud) so traffic passes the WAF.
- Enable **Cloudflare Managed Ruleset** and **OWASP Core Ruleset**.
- **Bot protection** / Turnstile on sign-up, login and contact forms.
- Custom rules: block non-standard methods, protect `/admin` and `/api/admin`
  paths, geo/ASN rules only if justified.
- Rate-limiting rules at the edge (see Section 10).
- **Lock origin** to Cloudflare IP ranges or use Cloudflare Tunnel so the
  origin cannot be hit directly.
- SSL/TLS mode **Full (strict)**; "Always Use HTTPS" on.
- Start rules in *log* mode, review, then switch to *block*.

---

## 9. SQL Injection, XSS & CSRF Protection

### SQL injection
- Parameterised queries / prepared statements only (via an ORM or query
  builder such as Prisma or Drizzle). No string-concatenated SQL.
- Validate every input on the server with a schema library (e.g. Zod).
- Database user for the app has least privilege (no `DROP`, no `GRANT`).

### Cross-site scripting (XSS)
- React escapes output by default; **ban `dangerouslySetInnerHTML`** unless
  content is sanitised (e.g. DOMPurify) and reviewed.
- Strict **Content-Security-Policy** with nonces (Section 12).
- Validate and encode user-generated content on output.
- Session cookies are `HttpOnly` so scripts cannot read them.

### Cross-site request forgery (CSRF)
- Cookies set with `SameSite=Lax` (or `Strict`) and `Secure`.
- State-changing requests only via `POST`/`PUT`/`PATCH`/`DELETE`.
- Verify `Origin` / `Host` headers on mutating requests (Next.js Server
  Actions do this; custom route handlers must too).
- Anti-CSRF token (double-submit or synchroniser) for any form/API using
  cookie authentication.

---

## 10. API Rate Limiting

- **Edge:** Cloudflare rate-limiting rules (e.g. login: 5 requests/min per IP;
  contact form: 3/min per IP).
- **Application:** token-bucket or sliding-window limiter (e.g. Redis/Upstash)
  per IP **and** per account on sensitive routes.
- Return `429 Too Many Requests` with `Retry-After`.
- Progressive delays and temporary lockout after repeated failed logins,
  without revealing whether an account exists.
- Request body size limits and timeouts on all routes.

---

## 11. Secure Authentication

- Use a maintained library (e.g. Auth.js / Better Auth) rather than custom
  crypto.
- Password policy per NIST SP 800-63B: minimum 8 characters (12 recommended),
  check against breached-password lists, no forced periodic rotation.
- Hashing: Argon2id.
- **MFA** (TOTP) available to all users, mandatory for admins.
- Sessions: `HttpOnly`, `Secure`, `SameSite` cookies; rotate session ID on
  login; idle and absolute timeouts; server-side revocation on logout and
  password change.
- Email verification and secure, single-use, short-lived password-reset
  tokens.
- Generic error messages to prevent account enumeration.
- Log authentication events for audit (without secrets).

---

## 12. HTTPS & Security Headers

### HTTPS
- TLS certificates via Cloudflare / hosting provider; HTTP → HTTPS redirect.
- **HSTS** `max-age=63072000; includeSubDomains; preload` — enable only after
  HTTPS is confirmed working on all subdomains.

### Headers
| Header | Value | Status |
|---|---|---|
| `X-Content-Type-Options` | `nosniff` | Implemented; verified locally (smoke test). Not yet verified in production |
| `X-Frame-Options` | `DENY` | Implemented; verified locally. Not yet verified in production |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Implemented. Not yet verified in production |
| `Permissions-Policy` | camera/mic/geolocation etc. disabled | Implemented. Not yet verified in production |
| `X-Powered-By` | Removed (`poweredByHeader: false`) | Implemented |
| `Content-Security-Policy` | Per-request nonce, `strict-dynamic`, no `unsafe-inline` (`proxy.ts`) | Implemented; verified locally (all scripts carry the nonce). Not yet verified in production |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` (production only) | Implemented in config; requires HTTPS deployment |
| `Cross-Origin-Opener-Policy` / `-Resource-Policy` | `same-origin` | Implemented |

Verification: scan with securityheaders.com and Mozilla Observatory after
deployment; target grade A.

---

## 13. Implementation Tracker

Evidence: `npm test` (unit), `npm run test:integration` (MySQL test database),
`tests/smoke/smoke.mjs` (end-to-end, 75 checks) — all passing locally on
2026-12-07. "Implemented" below means implemented and tested **locally**; no
production deployment exists yet.

| # | Item | Status |
|---|---|---|
| 1 | Security headers | Implemented (verified locally; production check pending) |
| 2 | `.env` files and uploads excluded from Git | Implemented |
| 3 | Privacy notice page | Implemented as a **draft** — legal review pending |
| 4 | Consent management | Implemented: purpose-specific, timestamped, versioned consent records; separate optional marketing consent; withdrawal. No cookie banner needed (no non-essential cookies or analytics) |
| 5 | Consent log / data inventory | Consent log implemented; formal data inventory document pending |
| 6 | Retention & deletion jobs | Implemented (admin button + `/api/cron/retention`); scheduler setup and legal sign-off on periods pending |
| 7 | Data principal rights | Implemented: request form + admin handling (export, withdraw, erase) |
| 8 | Grievance officer & process | Settings and display implemented; officer appointment pending |
| 9 | Cloudflare WAF | **Not active** — configuration steps in docs/SECURITY.md |
| 10 | SQLi / XSS / CSRF controls | Implemented and tested |
| 11 | Rate limiting | Implemented in-app (per process); edge rate limits pending with Cloudflare |
| 12 | Authentication (scrypt, lockout, sessions, TOTP MFA, RBAC) | Implemented and tested |
| 13 | CSP & HSTS | CSP implemented and verified locally; HSTS active only on HTTPS production |
| 14 | Breach response runbook | Planned |
| 15 | Legal review of this plan, notice and terms | Pending |
| 16 | Backups | Procedure documented (docs/BACKUP-RECOVERY.md); hosting setup pending |

**Definition of "Active in production":** implemented, deployed, re-tested
on the production environment (including a negative/attack test where
relevant), and evidence recorded in this table. No item is active in
production yet.
