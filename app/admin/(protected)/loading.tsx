/** Shown inside the admin shell while a page's server data loads (sidebar and header stay in place). */
export default function AdminLoading() {
  const bar = "rounded bg-slate-200 motion-safe:animate-pulse";
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <div className={`h-8 w-64 ${bar}`} />
      <div className={`mt-3 h-4 w-96 max-w-full ${bar}`} />
      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <div className={`h-3 w-24 ${bar}`} />
            <div className={`mt-4 h-7 w-12 ${bar}`} />
          </div>
        ))}
      </div>
      <div className="mt-6 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className={`mb-4 h-4 last:mb-0 ${bar}`} />
        ))}
      </div>
    </div>
  );
}
