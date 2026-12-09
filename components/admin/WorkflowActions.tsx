"use client";

import { useState } from "react";
import { AdminButton, FormMessage } from "@/components/admin/fields";
import { useAdminApi } from "@/hooks/useAdminApi";
import { TRANSITIONS, type WorkflowAction } from "@/lib/content/workflow";

/** Workflow transition controls for one content item (only the actions the user may take are passed in). */
export default function WorkflowActions({ type, id, actions, dirty }: { type: "course" | "article" | "page"; id: number; actions: WorkflowAction[]; dirty?: boolean }) {
  const { call, pending } = useAdminApi();
  const [open, setOpen] = useState<WorkflowAction | null>(null);
  const [comment, setComment] = useState("");
  const [when, setWhen] = useState("");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  if (!actions.length) return null;

  async function act(action: WorkflowAction) {
    setMsg(null);
    const body: Record<string, string> = { action };
    if (comment.trim()) body.comment = comment.trim();
    if (action === "schedule") {
      if (!when) return setMsg({ kind: "error", text: "Choose the date and time to publish." });
      body.publishAt = new Date(when).toISOString();
    }
    const res = await call<{ status: string }>("POST", `/api/admin/content/${type}/${id}/workflow`, body);
    if (!res.ok) return setMsg({ kind: "error", text: res.message });
    setOpen(null);
    setComment("");
    setMsg({ kind: "success", text: `${TRANSITIONS[action].label}: done. Status is now “${res.data.status.replace("_", " ")}”.` });
  }

  const needsForm = (a: WorkflowAction) => a === "return" || a === "approve" || a === "schedule" || a === "archive" || a === "unpublish";

  return (
    <div className="space-y-3">
      {dirty && <p className="text-xs text-amber-800">Save your changes before changing the status.</p>}
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <AdminButton
            key={a}
            variant={a === "publish" || a === "approve" ? "gold" : a === "archive" ? "danger" : a === "submit" ? "primary" : "secondary"}
            disabled={pending || dirty}
            aria-expanded={needsForm(a) ? open === a : undefined}
            onClick={() => (needsForm(a) ? setOpen(open === a ? null : a) : act(a))}
          >
            {TRANSITIONS[a].label}
          </AdminButton>
        ))}
      </div>
      {open && (
        <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-3">
          {open === "schedule" && (
            <label className="block text-sm font-medium text-slate-800">
              Publish on (your local time)
              <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="admin-input mt-1" />
            </label>
          )}
          {open !== "schedule" && (
            <label className="block text-sm font-medium text-slate-800">
              {open === "return" ? "What needs to change? (required)" : "Comment (optional)"}
              <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={1000} className="admin-input mt-1" />
            </label>
          )}
          <div className="flex gap-2">
            <AdminButton variant={open === "archive" ? "danger" : "primary"} disabled={pending || (open === "return" && !comment.trim())} onClick={() => act(open)}>
              Confirm: {TRANSITIONS[open].label}
            </AdminButton>
            <AdminButton variant="secondary" onClick={() => setOpen(null)}>
              Cancel
            </AdminButton>
          </div>
        </div>
      )}
      {msg && <FormMessage kind={msg.kind}>{msg.text}</FormMessage>}
    </div>
  );
}
