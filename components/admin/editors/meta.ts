import "server-only";
import type { EditorMeta } from "@/components/admin/editors/EditorFrame";
import type { AdminSession } from "@/lib/auth/session";
import { availableActions, editMode } from "@/lib/content/workflow";
import { formatDateTime } from "@/lib/format";
import { CONTENT_STATUSES } from "@/lib/validation/options";
import type { EntityRecord } from "@/services/content-store";

/** Serialisable editor metadata + the data to put in the form for this user. */
export function editorProps(record: EntityRecord | null, session: AdminSession): { meta: EditorMeta; initial: Record<string, unknown> | null } {
  if (!record) {
    return {
      meta: { id: null, status: "draft", statusLabel: "Draft", editMode: "direct", actions: [], reviewComment: null, pendingRevision: null, isApprover: session.permissions.has("content.approve") },
      initial: null,
    };
  }
  const mode = editMode(record.status, session.permissions);
  const statusLabel =
    CONTENT_STATUSES[record.status] + (record.status === "scheduled" && record.publishAt ? ` — goes live ${formatDateTime(record.publishAt)}` : "");
  const rev = record.pendingRevision;
  return {
    meta: {
      id: record.id,
      status: record.status,
      statusLabel,
      editMode: mode,
      actions: availableActions(record.status, session.permissions),
      reviewComment: record.reviewComment,
      isApprover: session.permissions.has("content.approve"),
      pendingRevision: rev
        ? { submittedBy: rev.submittedBy, submittedAt: formatDateTime(rev.submittedAt), changedFields: rev.changedFields ?? [], sensitiveFields: rev.sensitiveFields ?? [] }
        : null,
    },
    // Editors who can only propose changes continue from their pending proposal.
    initial: mode === "revision" && rev ? { ...record.data, ...rev.data } : record.data,
  };
}
