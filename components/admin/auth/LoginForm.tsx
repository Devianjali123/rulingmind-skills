"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminButton, FormMessage, TextInput } from "@/components/admin/fields";
import { useAdminApi } from "@/hooks/useAdminApi";

export default function LoginForm() {
  const router = useRouter();
  const { call, pending } = useAdminApi();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  return (
    <form
      className="mt-6 space-y-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        const res = await call<{ mfaRequired: boolean }>("POST", "/api/admin/auth/login", { email, password }, { refresh: false });
        if (!res.ok) {
          setError(res.status === 429 ? "Too many sign-in attempts. Wait a few minutes and try again." : res.message);
          setFieldErrors(res.fieldErrors);
          setPassword("");
          return;
        }
        router.replace(res.data.mfaRequired ? "/admin/login/mfa" : "/admin");
        router.refresh();
      }}
    >
      {error && <FormMessage kind="error">{error}</FormMessage>}
      <TextInput label="Email" type="email" autoComplete="username" value={email} onChange={setEmail} error={fieldErrors.email} required />
      <TextInput label="Password" type="password" autoComplete="current-password" value={password} onChange={setPassword} error={fieldErrors.password} required />
      <AdminButton type="submit" disabled={pending} className="w-full">
        {pending ? "Signing in…" : "Sign in"}
      </AdminButton>
      <p className="text-center text-sm">
        <Link href="/admin/forgot-password" className="text-navy-800 underline">
          Forgot your password?
        </Link>
      </p>
    </form>
  );
}
