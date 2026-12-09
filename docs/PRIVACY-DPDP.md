# Privacy and the DPDP Act: implementation notes

> **Not legal advice.** These features are engineering support for the Digital
> Personal Data Protection Act, 2023 and the DPDP Rules. They do **not** make
> RULINGMIND Skills compliant by themselves. The privacy notice, terms,
> retention periods, response times and processes must be reviewed by
> qualified legal counsel before launch. Nothing on the site claims compliance.

## What the system does

| Principle | Implementation |
|---|---|
| **Notice** | `/privacy` is a draft notice. It shows its version (`privacy.notice_version`) and the retention periods currently configured. Every form links to it and requires acknowledgement. |
| **Purpose-specific consent** | Each enquiry creates a `consent_records` row for `enquiry_response`. Marketing updates are a **separate, optional, unticked** checkbox and create their own `marketing` row. Each row has a timestamp and the notice version. |
| **Withdrawal** | A *withdraw consent* request on `/privacy/requests` withdraws marketing consent immediately, with a timestamp and method. Staff can also withdraw it from the request screen. |
| **Data minimisation** | Forms collect only what is needed to reply. Phone is optional unless a call-back is asked for. IP addresses and emails used for evidence are stored as keyed HMAC hashes, never raw IPs. Notification emails contain no personal data. There are no analytics or third-party trackers. |
| **Rights of the data principal** | Access (JSON export), correction (by staff, after verification), erasure (anonymisation), consent withdrawal, nomination and grievance, handled under **Admin → Privacy requests** with a *respond by* date. |
| **Grievance redressal** | The grievance officer's name and email are settings shown on `/privacy` and in the footer once filled in. |
| **Retention** | Configurable periods are applied by the retention job (manual from Settings, or `POST /api/cron/retention` daily). |
| **Security safeguards** | See [SECURITY.md](SECURITY.md). |
| **Accountability** | Admin activity and security events are logged, including every export and erasure. |

## Retention values (proposed; confirm with legal counsel)

| Setting | Default | What happens |
|---|---|---|
| `retention.enquiry_months` | 24 | Enquiries are anonymised and their notes deleted this long after closure (or after their last update, if never closed) |
| `retention.spam_days` | 30 | Enquiries marked spam are deleted after this many days |
| `retention.data_request_months` | 36 | Completed or rejected privacy requests are anonymised |
| `retention.security_log_months` | 13 | Activity and security logs are deleted (never less than 12 months) |
| `privacy.request_due_days` | 30 | Target response time shown to staff |

Expired sessions and used or expired tokens are removed on every run.

## To decide before launch

- [ ] Legal entity name, registration details and address (Data Fiduciary identity).
- [ ] Grievance officer (or Data Protection Officer, if required) name and email.
- [ ] Final privacy notice and terms, after legal review. Then update `privacy.notice_version`.
- [ ] Final retention periods and the request response time.
- [ ] Whether any processors are used (email provider, hosting, CRM) and the agreements with them.
- [ ] Data breach response: who decides, who notifies the Data Protection Board and affected people, and how quickly.
- [ ] Whether children's data could be collected (for example via college programmes), and the parental-consent process if so.
- [ ] Cookie or analytics consent if analytics are added later. None are used now.
