import type { Permission } from "@/lib/auth/permissions";

/**
 * Publishing workflow: Draft → In review → Approved → Scheduled/Published → Archived.
 *
 * Editing rules (enforced in services/content-store.ts):
 *  - draft:              editable directly.
 *  - in_review:          locked (an approver returns it to draft or approves it).
 *  - approved:           editing sends it back to draft — it must be re-approved.
 *  - scheduled/published: edits by non-approvers become a pending *revision*;
 *                         the live version is unchanged until an approver accepts it.
 *  - archived:           locked; restore to draft first.
 */
export const STATUSES = ["draft", "in_review", "approved", "scheduled", "published", "archived"] as const;
export type ContentStatus = (typeof STATUSES)[number];

export type WorkflowAction = "submit" | "approve" | "return" | "publish" | "schedule" | "unpublish" | "archive" | "restore";

interface Transition {
  from: ContentStatus[];
  to: ContentStatus;
  permission: Permission;
  label: string;
}

export const TRANSITIONS: Record<WorkflowAction, Transition> = {
  submit: { from: ["draft"], to: "in_review", permission: "content.edit", label: "Submit for approval" },
  approve: { from: ["in_review"], to: "approved", permission: "content.approve", label: "Approve" },
  return: { from: ["in_review", "approved"], to: "draft", permission: "content.approve", label: "Return to draft" },
  publish: { from: ["approved", "scheduled"], to: "published", permission: "content.publish", label: "Publish now" },
  schedule: { from: ["approved"], to: "scheduled", permission: "content.publish", label: "Schedule" },
  unpublish: { from: ["published", "scheduled"], to: "approved", permission: "content.publish", label: "Unpublish" },
  archive: { from: ["draft", "approved", "scheduled", "published"], to: "archived", permission: "content.publish", label: "Archive" },
  restore: { from: ["archived"], to: "draft", permission: "content.edit", label: "Restore to draft" },
};

export function canTransition(action: WorkflowAction, from: ContentStatus, perms: Set<Permission>): boolean {
  const t = TRANSITIONS[action];
  return t.from.includes(from) && perms.has(t.permission);
}

export function availableActions(from: ContentStatus, perms: Set<Permission>): WorkflowAction[] {
  return (Object.keys(TRANSITIONS) as WorkflowAction[]).filter((a) => canTransition(a, from, perms));
}

export type EditMode = "direct" | "direct_reset_to_draft" | "revision" | "locked";

/** How an edit to content in `status` is handled for a user with `perms`. */
export function editMode(status: ContentStatus, perms: Set<Permission>): EditMode {
  if (!perms.has("content.edit") && !perms.has("content.approve")) return "locked";
  switch (status) {
    case "draft":
      return perms.has("content.edit") ? "direct" : "locked";
    case "approved":
      return perms.has("content.edit") ? "direct_reset_to_draft" : "locked";
    case "scheduled":
    case "published":
      return perms.has("content.approve") ? "direct" : perms.has("content.edit") ? "revision" : "locked";
    default:
      return "locked";
  }
}

/**
 * Course fields whose change always requires approval (handoff §7: fee, date,
 * outcome, eligibility, affiliation, certificate) — highlighted for approvers.
 */
export const SENSITIVE_COURSE_FIELDS = [
  "feeMode", "feeAmount", "feeCurrency", "feeTaxNote", "feeIncludes", "cancellationTerms",
  "startDate", "endDate", "scheduleText", "seatLimit",
  "learningOutcomes", "eligibility", "prerequisites",
  "affiliationText", "certificateWording", "completionCriteria", "trainerDetails",
  "availability",
] as const;

/** Keys whose values differ (deep comparison via JSON). */
export function changedFields(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].filter((k) => JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null));
}

/** Is this content visible on the public site right now? */
export function isLive(status: ContentStatus, publishAt: Date | string | null, now = new Date()): boolean {
  if (status === "published") return true;
  if (status === "scheduled" && publishAt) return new Date(publishAt) <= now;
  return false;
}

/** SQL fragment for "live" rows (use with a table alias). */
export const LIVE_SQL = (alias: string) =>
  `(${alias}.status = 'published' OR (${alias}.status = 'scheduled' AND ${alias}.publish_at <= UTC_TIMESTAMP()))`;
