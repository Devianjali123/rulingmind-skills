"use client";

import { useState } from "react";
import { AdminButton, FormMessage, Select, TextArea, TextInput } from "@/components/admin/fields";
import { useAdminApi } from "@/hooks/useAdminApi";
import type { Option } from "@/lib/validation/options";

/** Status / assignment form for an enquiry or privacy request. */
export function CaseControls({
  url,
  status,
  statusOptions,
  assignedTo,
  staff,
  canAssign,
  canUpdate,
  resolutionNote,
  followUpAt,
}: {
  url: string;
  status: string;
  statusOptions: Option[];
  assignedTo: number | null;
  staff: Option[];
  canAssign: boolean;
  canUpdate: boolean;
  resolutionNote?: string | null;
  /** Enquiries only: follow-up reminder date (YYYY-MM-DD). */
  followUpAt?: string | null;
}) {
  const { call, pending } = useAdminApi();
  const [s, setS] = useState(status);
  const [a, setA] = useState(assignedTo ? String(assignedTo) : "");
  const [note, setNote] = useState(resolutionNote ?? "");
  const [fu, setFu] = useState(followUpAt ?? "");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  if (!canUpdate && !canAssign) return null;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setMsg(null);
        const body: Record<string, unknown> = {};
        if (canUpdate && s !== status) body.status = s;
        if (canAssign && a !== (assignedTo ? String(assignedTo) : "")) body.assignedTo = a ? Number(a) : null;
        if (resolutionNote !== undefined && note !== (resolutionNote ?? "")) body.resolutionNote = note;
        if (followUpAt !== undefined && canUpdate && fu !== (followUpAt ?? "")) body.followUpAt = fu || null;
        if (!Object.keys(body).length) return setMsg({ kind: "success", text: "No changes to save." });
        const res = await call("PATCH", url, body);
        setMsg(res.ok ? { kind: "success", text: "Updated." } : { kind: "error", text: res.message });
      }}
    >
      {canUpdate && <Select label="Status" value={s} onChange={setS} options={statusOptions} />}
      {canAssign && <Select label="Assigned to" value={a} onChange={setA} options={staff} emptyLabel="— Unassigned —" />}
      {followUpAt !== undefined && canUpdate && <TextInput label="Follow-up date" type="date" value={fu} onChange={setFu} hint="Shown in the list and in the “Follow-up due” filter. Clear it when done." />}
      {resolutionNote !== undefined && canUpdate && <TextArea label="Resolution note (internal)" rows={3} value={note} onChange={setNote} maxLength={4000} />}
      <AdminButton type="submit" disabled={pending}>
        Save
      </AdminButton>
      {msg && <FormMessage kind={msg.kind}>{msg.text}</FormMessage>}
    </form>
  );
}

export function NoteForm({ url }: { url: string }) {
  const { call, pending } = useAdminApi();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      noValidate
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        if (!note.trim()) return setError("Write a note first.");
        const res = await call("POST", url, { note });
        if (!res.ok) return setError(res.message);
        setNote("");
      }}
    >
      <TextArea label="Add an internal note" rows={3} value={note} onChange={setNote} maxLength={4000} error={error ?? undefined} hint="Visible to staff only. Do not record unnecessary personal data." />
      <AdminButton type="submit" variant="secondary" disabled={pending}>
        Add note
      </AdminButton>
    </form>
  );
}
