"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { AdminButton, FormMessage } from "@/components/admin/fields";
import WorkflowActions from "@/components/admin/WorkflowActions";
import { useAdminApi } from "@/hooks/useAdminApi";
import type { EditMode, WorkflowAction } from "@/lib/content/workflow";

export interface EditorMeta {
  id: number | null;
  status: string;
  statusLabel: string;
  editMode: EditMode;
  actions: WorkflowAction[];
  reviewComment: string | null;
  pendingRevision: { submittedBy: string | null; submittedAt: string; changedFields: string[]; sensitiveFields: string[] } | null;
  isApprover: boolean;
}

const MODE_NOTE: Partial<Record<EditMode, string>> = {
  direct_reset_to_draft: "This item is approved. Saving changes returns it to draft, and it must be approved again before publishing.",
  revision: "This item is live. When you save, your changes are sent for approval and the website keeps showing the current version until an approver accepts them.",
};

/** Layout for content editors: status/workflow sidebar, edit-mode notices and the save bar. */
export default function EditorFrame({
  type,
  meta,
  children,
  onSave,
  saving,
  dirty,
  message,
}: {
  type: "course" | "article" | "page";
  meta: EditorMeta;
  children: ReactNode;
  onSave: () => Promise<boolean> | void;
  saving: boolean;
  dirty: boolean;
  message: { kind: "error" | "success"; text: string } | null;
}) {
  const locked = meta.editMode === "locked";
  const liveApproverEdit = meta.editMode === "direct" && (meta.status === "published" || meta.status === "scheduled");
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!locked) onSave();
        }}
        className="space-y-6"
      >
        {message && <FormMessage kind={message.kind}>{message.text}</FormMessage>}
        {type !== "page" && meta.id ? (
          // Pages show their own preview bar (with the page address); courses and articles get it here.
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
            <p>
              {type === "course" ? "Course page" : "Insight article"} on the website. Changes appear only after publishing.
              {dirty ? " Preview shows the last saved version: save first to see your latest changes." : ""}
            </p>
            <a
              href={`/preview/${type === "course" ? "courses" : "articles"}/${meta.id}`}
              target="_blank"
              rel="noopener"
              className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 bg-white px-3 font-medium text-navy-900 hover:bg-slate-50"
            >
              Preview saved version <span aria-hidden="true">↗</span>
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </div>
        ) : null}
        {meta.reviewComment && meta.status === "draft" && (
          <FormMessage kind="info">
            <strong>Reviewer comment:</strong> {meta.reviewComment}
          </FormMessage>
        )}
        {MODE_NOTE[meta.editMode] && <FormMessage kind="info">{MODE_NOTE[meta.editMode]}</FormMessage>}
        {liveApproverEdit && <FormMessage kind="info">This item is live. As an approver, your saved changes apply to the website immediately and are logged.</FormMessage>}
        {locked && (
          <FormMessage kind="info">
            {meta.status === "in_review"
              ? "This item is awaiting review and cannot be edited. An approver can approve it or return it to draft."
              : meta.status === "archived"
                ? "This item is archived. Restore it to draft to edit it."
                : "You can view this item but your role cannot edit it in its current status."}
          </FormMessage>
        )}
        <fieldset disabled={locked} className="space-y-6">
          {children}
        </fieldset>
        {!locked && <ActionBar type={type} meta={meta} onSave={onSave} saving={saving} dirty={dirty} />}
      </form>

      <aside className="space-y-4 xl:sticky xl:top-4 xl:self-start">
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-700">Status</h2>
          <p className="mt-2 font-display text-lg font-bold text-navy-900">{meta.id ? meta.statusLabel : "New (not saved)"}</p>
          <p className="mt-1 text-xs text-slate-500">Draft → In review → Approved → Scheduled / Published → Archived</p>
          {meta.id && (
            <div className="mt-4">
              {/* Submit and Publish live in the action bar when it is shown; avoid duplicate buttons. */}
              <WorkflowActions type={type} id={meta.id} actions={locked ? meta.actions : meta.actions.filter((a) => a !== "submit" && a !== "publish")} dirty={dirty} />
            </div>
          )}
        </section>
        {meta.pendingRevision && (
          <section className="rounded-lg border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
            <h2 className="font-semibold">Proposed changes awaiting approval</h2>
            <p className="mt-1">
              Submitted by {meta.pendingRevision.submittedBy ?? "an editor"} on {meta.pendingRevision.submittedAt}. Fields: {meta.pendingRevision.changedFields.join(", ") || "none"}.
            </p>
            {meta.pendingRevision.sensitiveFields.length > 0 && (
              <p className="mt-2 font-semibold">Includes approval-sensitive fields: {meta.pendingRevision.sensitiveFields.join(", ")}</p>
            )}
            {meta.isApprover ? (
              <Link href="/admin/reviews" className="mt-2 inline-block font-semibold underline">
                Review in the approvals queue
              </Link>
            ) : (
              <p className="mt-2">The form shows your proposed version. Saving again replaces the proposal.</p>
            )}
          </section>
        )}
        <section className="rounded-lg border border-slate-200 bg-white p-5 text-xs text-slate-600 shadow-sm">
          <p>
            Fields marked <span className="rounded bg-gold-100 px-1 font-semibold uppercase text-gold-900">Approval</span> (fees, dates, outcomes, eligibility, affiliations,
            certificates) are highlighted to approvers whenever they change.
          </p>
          <p className="mt-2">Only publish details that have been confirmed. Leave a field empty rather than guess.</p>
        </section>
      </aside>
    </div>
  );
}

/**
 * Sticky bar with the main steps: Save draft, Submit for approval, Publish.
 * Buttons follow the existing workflow; the server enforces it again. Nothing
 * is ever published without an explicit, confirmed click.
 */
function ActionBar({
  type,
  meta,
  onSave,
  saving,
  dirty,
}: {
  type: "course" | "article" | "page";
  meta: EditorMeta;
  onSave: () => Promise<boolean> | void;
  saving: boolean;
  dirty: boolean;
}) {
  const { call, pending } = useAdminApi();
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = saving || pending;
  const live = meta.status === "published" || meta.status === "scheduled";
  const canSubmit = meta.actions.includes("submit");
  const canPublish = meta.actions.includes("publish");

  const saveLabel = !meta.id
    ? "Create draft"
    : meta.editMode === "revision"
      ? "Submit changes for approval"
      : meta.editMode === "direct_reset_to_draft"
        ? "Save (returns to draft)"
        : live
          ? "Save changes (live)"
          : "Save draft";

  async function transition(action: WorkflowAction) {
    setError(null);
    const res = await call<{ status: string }>("POST", `/api/admin/content/${type}/${meta.id}/workflow`, { action });
    if (!res.ok) setError(res.message);
    setConfirmPublish(false);
  }

  async function saveAndSubmit() {
    if (dirty && !(await onSave())) return; // validation or save failed: messages are shown above
    await transition("submit");
  }

  let publishNote: string | null = null;
  if (meta.id && !live && !canPublish) {
    publishNote =
      meta.status === "approved"
        ? "Approved. Your role cannot publish; a user with publish permission can."
        : meta.status === "in_review"
          ? "Waiting for an approver. Publishing is possible after approval."
          : "Publishing becomes available after the page is submitted and approved.";
  }

  return (
    <div className="sticky bottom-0 z-10 -mx-1 border-t border-slate-200 bg-slate-100/95 px-1 py-3 backdrop-blur">
      <div className="flex flex-wrap items-center gap-3">
        <AdminButton type="submit" variant={meta.id && (canSubmit || canPublish) ? "secondary" : "primary"} disabled={busy}>
          {saving ? "Saving…" : saveLabel}
        </AdminButton>
        {meta.id && meta.status === "draft" && (
          <AdminButton variant="primary" disabled={busy || !canSubmit} onClick={saveAndSubmit} title={canSubmit ? undefined : "Your role cannot submit content"}>
            {dirty ? "Save and submit for approval" : "Submit for approval"}
          </AdminButton>
        )}
        {meta.id && !live && meta.status !== "archived" && (
          <AdminButton variant="gold" disabled={busy || !canPublish || dirty} onClick={() => setConfirmPublish(true)} aria-describedby={publishNote ? "publish-note" : undefined}>
            Publish
          </AdminButton>
        )}
        {dirty && <span className="text-sm text-amber-800">Unsaved changes</span>}
      </div>
      {publishNote && (
        <p id="publish-note" className="mt-2 text-xs text-slate-600">
          {publishNote}
        </p>
      )}
      {canPublish && dirty && <p className="mt-2 text-xs text-amber-800">Save your changes before publishing.</p>}
      {confirmPublish && (
        <div role="alertdialog" aria-labelledby="publish-confirm" className="mt-3 rounded-md border border-gold-300 bg-gold-50 p-3">
          <p id="publish-confirm" className="text-sm font-semibold text-navy-900">
            Publish now? This version will appear on the public website immediately.
          </p>
          <div className="mt-2 flex gap-2">
            <AdminButton variant="gold" disabled={busy} onClick={() => transition("publish")}>
              Confirm: Publish now
            </AdminButton>
            <AdminButton variant="secondary" onClick={() => setConfirmPublish(false)}>
              Cancel
            </AdminButton>
          </div>
        </div>
      )}
      {error && (
        <div className="mt-3">
          <FormMessage kind="error">{error}</FormMessage>
        </div>
      )}
    </div>
  );
}
