"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminButton } from "@/components/admin/fields";
import { useAdminApi } from "@/hooks/useAdminApi";

/**
 * A button that performs one admin API call, with an optional confirmation
 * step (for destructive or irreversible actions) and inline result message.
 */
export default function ActionButton({
  label,
  method = "POST",
  url,
  body,
  confirm,
  variant = "secondary",
  redirectTo,
  successMessage,
}: {
  label: string;
  method?: "POST" | "PUT" | "PATCH" | "DELETE";
  url: string;
  body?: unknown;
  confirm?: string;
  variant?: "primary" | "secondary" | "danger" | "gold";
  redirectTo?: string;
  successMessage?: string;
}) {
  const router = useRouter();
  const { call, pending } = useAdminApi();
  const [asking, setAsking] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function run() {
    setAsking(false);
    setMsg(null);
    const res = await call(method, url, body);
    if (!res.ok) return setMsg({ ok: false, text: res.message });
    if (redirectTo) router.push(redirectTo);
    else if (successMessage) setMsg({ ok: true, text: successMessage });
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {asking ? (
        <span role="group" aria-label="Confirm action" className="inline-flex flex-wrap items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-sm text-amber-950">
          {confirm}
          <AdminButton variant={variant === "danger" ? "danger" : "primary"} onClick={run} disabled={pending} className="h-7 px-3">
            Confirm
          </AdminButton>
          <AdminButton variant="secondary" onClick={() => setAsking(false)} className="h-7 px-3">
            Cancel
          </AdminButton>
        </span>
      ) : (
        <AdminButton variant={variant} disabled={pending} onClick={() => (confirm ? setAsking(true) : run())}>
          {pending ? "Working…" : label}
        </AdminButton>
      )}
      {msg && (
        <span role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-sm text-emerald-800" : "text-sm text-red-700"}>
          {msg.text}
        </span>
      )}
    </span>
  );
}
