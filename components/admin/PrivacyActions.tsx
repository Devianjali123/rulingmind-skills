"use client";

import { useState } from "react";
import { AdminButton, FormMessage, TextInput } from "@/components/admin/fields";
import { useAdminApi } from "@/hooks/useAdminApi";

/** Fulfilment actions for a data-principal request (after identity verification). */
export default function PrivacyActions({ id, hasEmail, marketingActive }: { id: number; hasEmail: boolean; marketingActive: number }) {
  const { call, pending } = useAdminApi();
  const [mode, setMode] = useState<"withdraw_marketing" | "erase" | null>(null);
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  if (!hasEmail) return <p className="text-sm text-slate-600">This request has been anonymised; no further data actions are possible.</p>;

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-700">Verify the requester&apos;s identity before taking any action (for example, reply from the email on record).</p>
      <div className="flex flex-wrap gap-2">
        <a href={`/api/admin/privacy-requests/${id}/export`} className="inline-flex h-9 items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50">
          Download data (JSON)
        </a>
        <AdminButton variant="secondary" disabled={!marketingActive} onClick={() => setMode("withdraw_marketing")}>
          Withdraw marketing consent{marketingActive ? ` (${marketingActive})` : ""}
        </AdminButton>
        <AdminButton variant="danger" onClick={() => setMode("erase")}>
          Erase personal data…
        </AdminButton>
      </div>
      {mode && (
        <form
          noValidate
          className="space-y-3 rounded-md border border-red-200 bg-red-50 p-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setMsg(null);
            const res = await call<Record<string, number>>("POST", `/api/admin/privacy-requests/${id}/actions`, { action: mode, confirmEmail: email });
            if (!res.ok) return setMsg({ kind: "error", text: res.message });
            setMode(null);
            setEmail("");
            setMsg({ kind: "success", text: mode === "erase" ? "Personal data erased and enquiries anonymised." : "Marketing consent withdrawn." });
          }}
        >
          <p className="text-sm text-red-950">
            {mode === "erase"
              ? "This anonymises every enquiry from this email, deletes their internal notes and removes the email from consent records. It cannot be undone."
              : "This records withdrawal of all active marketing consent for this email."}
          </p>
          <TextInput label="Type the requester's email to confirm" type="email" value={email} onChange={setEmail} required autoComplete="off" />
          <div className="flex gap-2">
            <AdminButton type="submit" variant="danger" disabled={pending || !email}>
              Confirm
            </AdminButton>
            <AdminButton variant="secondary" onClick={() => setMode(null)}>
              Cancel
            </AdminButton>
          </div>
        </form>
      )}
      {msg && <FormMessage kind={msg.kind}>{msg.text}</FormMessage>}
    </div>
  );
}
