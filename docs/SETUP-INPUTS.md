# Business inputs still needed

The site works without these, and nothing has been invented to fill the gaps:
empty settings are simply not shown, and pages show neutral built-in text.
Each item below needs an approved real value.

## Brand assets
- [ ] Approved RULINGMIND Skills logo lockup: SVG for the header and footer, plus a monochrome version. The header currently uses a text wordmark (`components/Logo.tsx`).
- [ ] Favicon set and the default Open Graph image (1200×630).
- [ ] Photography or illustrations you have the rights to use (upload them in **Admin → Media** with alt text and usage rights).

## Programmes (Admin → Courses)
- [ ] Programme list: titles, categories, summaries, syllabus modules and learning outcomes.
- [ ] For each programme:
  - delivery format, duration, schedule and dates;
  - prerequisites and eligibility;
  - assessment and completion criteria;
  - approved fee and tax note, or "Request details";
  - cancellation and refund terms.
- [ ] Trainer details. Only confirmed trainers, with their consent.
- [ ] Certificate wording, and any affiliations or partnerships. Only those confirmed in writing.
- [ ] Insights articles, with real authors.

## Settings (Admin → Settings)
| Setting | Purpose |
|---|---|
| `contact.email`, `contact.phone`, `contact.address` | Contact page and footer |
| `contact.accessibility_email` | Accessibility feedback |
| `legal.entity_name`, `legal.registration` | Footer and legal pages |
| `grievance.officer_name`, `grievance.email` | DPDP grievance officer (privacy page and footer) |
| `social.*` | Official social profile URLs |
| `links.lms_url` | Learner Login (prefilled with `https://learn.rulingmind.com`; confirm it) |
| `links.lms_help_url` | Optional LMS help page |
| `links.internships_url` | Approved internships site (prefilled with `https://rulingmind.in`; confirm it) |
| `seo.default_description` | Default meta description |
| `integrations.enquiry_notify_email` | Mailbox notified of new enquiries |
| `privacy.*`, `retention.*` | Confirm with legal counsel |

## Legal
- [ ] Final privacy notice and terms of use (the current pages are drafts).
- [ ] Decisions listed in [PRIVACY-DPDP.md](PRIVACY-DPDP.md).

## Infrastructure and credentials (never paste them in chat or commit them)
- [ ] Production hosting (Node.js) and domain DNS.
- [ ] Managed MySQL 8 with TLS and backups.
- [ ] SMTP provider account (`SMTP_*`).
- [ ] Cloudflare account and configuration ([SECURITY.md](SECURITY.md)), then set `TRUSTED_IP_HEADER`.
- [ ] Security contact address for vulnerability reports.
- [ ] Optional later: a CRM destination, privacy-respecting analytics (would need a consent review), and Turnstile for the forms.
