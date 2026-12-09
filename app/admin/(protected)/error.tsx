"use client";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const dbDown = /database/i.test(error.message);
  return (
    <div className="mx-auto max-w-lg py-16 text-center" role="alert">
      <h1 className="font-display text-2xl font-bold text-navy-900">{dbDown ? "The database is unavailable" : "Something went wrong"}</h1>
      <p className="mt-3 text-slate-600">
        {dbDown ? "Check that MySQL is running and the connection settings are correct, then try again." : "The page could not be loaded. Try again; if it keeps happening, check the server logs."}
        {error.digest && <span className="mt-2 block text-xs text-slate-500">Reference: {error.digest}</span>}
      </p>
      <button type="button" onClick={reset} className="mt-6 rounded-md bg-navy-900 px-4 py-2 text-sm font-semibold text-white">
        Try again
      </button>
    </div>
  );
}
