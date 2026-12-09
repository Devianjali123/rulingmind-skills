import type { Metadata } from "next";
import ForgotPasswordForm from "@/components/admin/auth/ForgotPasswordForm";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="font-display text-xl font-bold text-navy-900">Reset your password</h1>
      <p className="mt-1 text-sm text-slate-600">Enter your admin email. If an active account uses it, we will email a link that works for 30 minutes.</p>
      <ForgotPasswordForm />
    </>
  );
}
