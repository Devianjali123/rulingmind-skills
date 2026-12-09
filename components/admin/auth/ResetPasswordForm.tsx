"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminButton, FormMessage, TextInput } from "@/components/admin/fields";
import { useAdminApi } from "@/hooks/useAdminApi";
import { resetPasswordSchema } from "@/lib/validation/auth";

export default function ResetPasswordForm({ token }: { token: string }) {
  const { call, pending } = useAdminApi();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (done)
    return (
      <div className="mt-6 space-y-4">
        <FormMessage kind="success">Your password has been set. All other sessions were signed out.</FormMessage>
        <Link href="/admin/login" className="block text-center text-sm font-semibold text-navy-800 underline">
          Sign in
        </Link>
      </div>
    );

  return (
    <form
      className="mt-6 space-y-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        const parsed = resetPasswordSchema.safeParse({ token, password, confirm });
        if (!parsed.success) {
          setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
          return;
        }
        setErrors({});
        const res = await call("POST", "/api/admin/auth/password/reset", { token, password, confirm }, { refresh: false });
        if (!res.ok) {
          setError(res.message);
          setErrors(res.fieldErrors);
          return;
        }
        setDone(true);
      }}
    >
      {error && <FormMessage kind="error">{error}</FormMessage>}
      <TextInput label="New password" type="password" autoComplete="new-password" value={password} onChange={setPassword} error={errors.password} required />
      <TextInput label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={setConfirm} error={errors.confirm} required />
      <AdminButton type="submit" disabled={pending} className="w-full">
        {pending ? "Saving…" : "Set password"}
      </AdminButton>
    </form>
  );
}
