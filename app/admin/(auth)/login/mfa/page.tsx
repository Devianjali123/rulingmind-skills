import type { Metadata } from "next";
import { redirect } from "next/navigation";
import MfaForm from "@/components/admin/auth/MfaForm";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Verify sign-in" };

export default async function AdminMfaPage() {
  const session = await getSession().catch(() => null);
  if (!session) redirect("/admin/login");
  if (!session.mfaPending) redirect("/admin");
  return (
    <>
      <h1 className="font-display text-xl font-bold text-navy-900">Two-step verification</h1>
      <p className="mt-1 text-sm text-slate-600">Enter the 6-digit code from your authenticator app.</p>
      <MfaForm />
    </>
  );
}
