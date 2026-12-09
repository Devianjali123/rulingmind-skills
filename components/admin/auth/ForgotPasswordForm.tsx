"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminButton, FormMessage, TextInput } from "@/components/admin/fields";
import { useAdminApi } from "@/hooks/useAdminApi";

export default function ForgotPasswordForm() {
  const { call, pending } = useAdminApi();
  const [email, setEmail] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (done)
    return (
      <div className="mt-6 space-y-4">
        <FormMessage kind="success">{done}</FormMessage>
        <Link href="/admin/login" className="block text-center text-sm text-navy-800 underline">
          Back to sign in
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
        const res = await call<{ message: string }>("POST", "/api/admin/auth/password/forgot", { email }, { refresh: false });
        if (!res.ok) return setError(res.status === 429 ? "Too many requests. Try again later." : res.message);
        setDone(res.data.message);
      }}
    >
      {error && <FormMessage kind="error">{error}</FormMessage>}
      <TextInput label="Email" type="email" autoComplete="username" value={email} onChange={setEmail} required />
      <AdminButton type="submit" disabled={pending} className="w-full">
        {pending ? "Sending…" : "Send reset link"}
      </AdminButton>
      <Link href="/admin/login" className="block text-center text-sm text-navy-800 underline">
        Back to sign in
      </Link>
    </form>
  );
}
