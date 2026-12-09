import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Access denied" };

export default function ForbiddenPage() {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <p className="eyebrow">403</p>
      <h1 className="mt-2 font-display text-2xl font-bold text-navy-900">You do not have access to this area</h1>
      <p className="mt-3 text-slate-600">Your role does not include this permission. If you need it for your work, ask a Super Admin to review your role.</p>
      <Link href="/admin" className="mt-6 inline-block font-semibold text-navy-800 underline">
        Go to the dashboard
      </Link>
    </div>
  );
}
