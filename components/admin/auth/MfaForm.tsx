"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminButton, FormMessage, TextInput } from "@/components/admin/fields";
import { useAdminApi } from "@/hooks/useAdminApi";

export default function MfaForm() {
  const router = useRouter();
  const { call, pending } = useAdminApi();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="mt-6 space-y-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        const res = await call("POST", "/api/admin/auth/mfa", { code: code.replace(/\s/g, "") }, { refresh: false });
        if (!res.ok) {
          setError(res.status === 429 ? "Too many attempts. Wait a few minutes and try again." : res.message);
          setCode("");
          return;
        }
        router.replace("/admin");
        router.refresh();
      }}
    >
      {error && <FormMessage kind="error">{error}</FormMessage>}
      <TextInput label="Authentication code" value={code} onChange={setCode} autoComplete="one-time-code" maxLength={7} required />
      <AdminButton type="submit" disabled={pending || code.replace(/\s/g, "").length !== 6} className="w-full">
        {pending ? "Verifying…" : "Verify"}
      </AdminButton>
      <p className="text-xs text-slate-500">Lost access to your authenticator? Ask a Super Admin to reset MFA on your account.</p>
    </form>
  );
}
