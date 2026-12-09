import Link from "next/link";

export default function AdminAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="pattern-grid flex min-h-screen flex-1 items-center justify-center bg-navy-900 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <p className="font-display text-2xl font-extrabold tracking-[0.08em] text-white">RULINGMIND</p>
          <p className="mt-1 text-xs font-semibold uppercase tracking-[0.3em] text-gold-300">Skills administration</p>
        </div>
        <div className="rounded-xl bg-white p-7 shadow-2xl">{children}</div>
        <p className="mt-6 text-center text-sm text-navy-200">
          <Link href="/" className="hover:text-white hover:underline">
            ← Back to the website
          </Link>
        </p>
      </div>
    </main>
  );
}
