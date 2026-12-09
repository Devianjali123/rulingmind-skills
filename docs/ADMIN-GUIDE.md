# Admin guide

The admin area is at `/admin`. Sign-in requires an email and password, plus a
6-digit code if MFA is enabled. Enabling MFA under **My account** is strongly
recommended for everyone and expected for Super Admins.

Sessions end after **60 minutes of inactivity** or **12 hours** in total.
Changing your password signs out your other sessions.

## Roles

| Permission | Super Admin | Site Administrator | Content Editor | Approver / Business Owner | Enquiry Handler |
|---|:-:|:-:|:-:|:-:|:-:|
| dashboard.view | ✓ | ✓ | ✓ | ✓ | ✓ |
| reports.view | ✓ | ✓ | | ✓ | |
| content.view | ✓ | ✓ | ✓ | ✓ | |
| content.edit | ✓ | ✓ | ✓ | | |
| content.approve | ✓ | | | ✓ | |
| content.publish | ✓ | ✓ | | | |
| categories.manage | ✓ | ✓ | | | |
| navigation.manage | ✓ | ✓ | | | |
| media.manage | ✓ | ✓ | ✓ | | |
| enquiries.view_all | ✓ | ✓ | | | |
| enquiries.view_assigned | ✓ | | | | ✓ |
| enquiries.update | ✓ | ✓ | | | ✓ |
| enquiries.assign | ✓ | ✓ | | | |
| enquiries.export | ✓ | ✓ | | | |
| privacy.manage | ✓ | ✓ | | | |
| settings.content | ✓ | ✓ | | | |
| settings.manage | ✓ | | | | |
| users.manage | ✓ | | | | |
| roles.manage | ✓ | | | | |
| audit.view | ✓ | | | | |
| maintenance.run | ✓ | | | | |

A Super Admin can change these grants and create custom roles under **Roles
& permissions**. The Super Admin role always has every permission.

By default, content cannot be both approved and published by the same role: Approvers approve, Site Administrators publish.

## Administrators

- **Invite** someone under *Administrators → Invite*.
  - A one-time link is shown once (valid 72 hours). Send it through a trusted channel.
  - The person sets their own password; nobody else ever knows it.
- **Reset a password**:
  - The user can use *Forgot password*, which emails a link valid for 30 minutes. This needs SMTP configured.
  - Or an admin can create a one-time reset link (valid 24 hours).
- **Lost phone**: an admin with `users.manage` can **Reset MFA** on the account.
- **Deactivate** blocks sign-in immediately and ends all of the user's sessions.
- **Safeguards**:
  - You cannot deactivate yourself.
  - At least one active Super Admin must always remain.

## Content workflow

```
Draft ──submit──▶ In review ──approve──▶ Approved ──publish / schedule──▶ Published / Scheduled ──archive──▶ Archived
  ▲                   │ return (comment required)        │ unpublish ◀────────┘                              │
  └───────────────────┴──────────────────────────────────┴──────────────────── restore to draft ◀─────────────┘
```

- **Nothing becomes public** without approval by an Approver and publication by someone with `content.publish`.
- **Editing in each status**:
  - **Draft**: edit freely.
  - **In review**: locked.
  - **Approved**: editing sends the item back to draft.
- **Editing live content** (published or scheduled) as an editor creates a
  **proposed change**. The website keeps the current version until an
  approver accepts the change under **Approvals**, which shows a field-by-field
  comparison. Approvers may edit live content directly; every change is logged.
- **Approval-sensitive course fields** are marked *Approval* in the editor and
  highlighted in the comparison: fees, dates, schedule, seats, outcomes,
  prerequisites, eligibility, affiliations, certificate wording, completion
  criteria, trainers and availability.
- **Pages** (Home, About and so on) keep their built-in text until a CMS
  version is published. Empty CMS fields fall back to the built-in text.
- **Formatting** in text areas: `## Heading`, `### Subheading`, `- bullet` and
  `1. numbered`. HTML is shown as text, never run.
- **Only enter confirmed information.** Leave a field empty rather than guess. Use
  "Request details" for fees until a fee is approved.

## Enquiries

- **Filters**: type, status, assignee, date range and search (reference, name, email, organisation). Spam is hidden unless you filter for it.
- **Handling an enquiry**: set its status (New, In progress, Responded, Closed, Spam), assign it, and add internal notes.
- **Spam flags**: an enquiry submitted unusually fast is flagged as *Possible spam*. Review it before responding.
- **Marketing**: the consent panel shows whether marketing consent was given. Do not send marketing to anyone without active consent.
- **Export CSV** follows the current filters and is logged. Store exports securely and delete them when done.

## Privacy requests

1. **Verify the requester's identity** before releasing or erasing anything, for example by replying from the email on record.
2. **Access**: *Download data (JSON)* gives everything held for that email: enquiries, consents and requests.
3. **Withdraw marketing**: records the withdrawal. Web requests of type *withdraw consent* are applied automatically.
4. **Erase**: anonymises every enquiry from the email, deletes its notes and
   removes the email from consent records. A keyed hash is kept as evidence. **This cannot be undone.**
5. Record what you did in the resolution note and set the status to *Completed* or *Rejected*.
   The *respond by* date comes from the `privacy.request_due_days` setting. Confirm that period with legal counsel.

## Settings

- **Contact, legal, grievance, links, social and SEO**: values appear on the site only when filled in.
- **Retention periods**: applied by the retention job. Run it manually from Settings, or schedule `POST /api/cron/retention`.
- **Navigation**: edited on its own page.
