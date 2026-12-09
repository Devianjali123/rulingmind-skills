import Link from "next/link";
import { cn } from "@/lib/utils";
import LinkPendingIndicator from "@/components/ui/LinkPendingIndicator";

/** Accessible link-based pagination that preserves the current query string. */
export default function Pagination({
  page,
  pageCount,
  basePath,
  params,
}: {
  page: number;
  pageCount: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  if (pageCount <= 1) return null;
  const href = (p: number) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== "page") qs.set(k, v);
    if (p > 1) qs.set("page", String(p));
    const s = qs.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1);

  const linkCls = "relative inline-flex h-10 min-w-10 items-center justify-center rounded-md border px-3 text-sm font-medium";
  return (
    <nav aria-label="Pagination" className="mt-12 flex items-center justify-center gap-2">
      {page > 1 ? (
        <Link href={href(page - 1)} className={cn(linkCls, "border-slate-300 text-navy-900 hover:bg-navy-50")} rel="prev">
          Previous
          <LinkPendingIndicator className="inset-x-2" />
        </Link>
      ) : null}
      <ul className="flex items-center gap-2">
        {pages.map((p, i) => (
          <li key={p} className="flex items-center gap-2">
            {i > 0 && p - pages[i - 1] > 1 && <span aria-hidden="true">…</span>}
            <Link
              href={href(p)}
              aria-current={p === page ? "page" : undefined}
              aria-label={`Page ${p}`}
              className={cn(linkCls, p === page ? "border-navy-900 bg-navy-900 text-white" : "border-slate-300 text-navy-900 hover:bg-navy-50")}
            >
              {p}
              <LinkPendingIndicator className="inset-x-2" />
            </Link>
          </li>
        ))}
      </ul>
      {page < pageCount ? (
        <Link href={href(page + 1)} className={cn(linkCls, "border-slate-300 text-navy-900 hover:bg-navy-50")} rel="next">
          Next
          <LinkPendingIndicator className="inset-x-2" />
        </Link>
      ) : null}
    </nav>
  );
}
