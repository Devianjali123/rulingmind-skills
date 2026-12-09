"use client";

import Link from "next/link";
import LinkPendingIndicator from "@/components/ui/LinkPendingIndicator";

/** Friendly error state for public pages — never shows internal details. */
export default function SiteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="bg-white py-24">
      <div className="container-page max-w-2xl text-center" role="alert">
        <h1 className="text-3xl font-extrabold tracking-tight">Something went wrong</h1>
        <p className="mt-4 text-lg text-slate-600">This page could not be loaded right now. Please try again in a moment.</p>
        <div className="mt-8 flex justify-center gap-3">
          <button type="button" onClick={reset} className="inline-flex h-11 items-center rounded-md bg-navy-900 px-5 text-sm font-semibold text-white hover:bg-navy-700">
            Try again
          </button>
          <Link href="/" className="relative inline-flex h-11 items-center rounded-md border border-navy-900 px-5 text-sm font-semibold text-navy-900 hover:bg-navy-50">
            Home
            <LinkPendingIndicator />
          </Link>
        </div>
      </div>
    </section>
  );
}
