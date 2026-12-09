import type { Metadata } from "next";
import Link from "next/link";
import ResetPasswordForm from "@/components/admin/auth/ResetPasswordForm";

export const metadata: Metadata = { title: "Set password", referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = (await searchParams).token;
  const token = typeof raw === "string" && raw.length >= 20 && raw.length <= 200 ? raw : null;
  return (
    <>
      <h1 className="font-display text-xl font-bold text-navy-900">Set a new password</h1>
      {token ? (
        <>
          <p className="mt-1 text-sm text-slate-600">Use at least 12 characters. A passphrase of several unrelated words works well.</p>
          <ResetPasswordForm token={token} />
        </>
      ) : (
        <p className="mt-3 text-sm text-slate-700">
          This link is incomplete. Open the full link from your email, or{" "}
          <Link href="/admin/forgot-password" className="font-semibold text-navy-800 underline">
            request a new one
          </Link>
          .
        </p>
      )}
    </>
  );
}
