import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoginForm from "@/components/admin/auth/LoginForm";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function AdminLoginPage() {
  const session = await getSession().catch(() => null);
  if (session && !session.mfaPending) redirect("/admin");
  if (session?.mfaPending) redirect("/admin/login/mfa");
  return (
    <>
      <h1 className="font-display text-xl font-bold text-navy-900">Sign in</h1>
      <p className="mt-1 text-sm text-slate-600">For authorised RULINGMIND Skills staff only. Activity is logged.</p>
      <LoginForm />
    </>
  );
}
