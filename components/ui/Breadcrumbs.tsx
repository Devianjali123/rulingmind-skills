import Link from "next/link";
import { cn } from "@/lib/utils";
import LinkPendingIndicator from "@/components/ui/LinkPendingIndicator";

export type Crumb = { label: string; href?: string };

export default function Breadcrumbs({ items, tone = "dark" }: { items: Crumb[]; tone?: "dark" | "light" }) {
  const all: Crumb[] = [{ label: "Home", href: "/" }, ...items];
  return (
    <nav aria-label="Breadcrumb">
      <ol className={cn("flex flex-wrap items-center gap-2 text-sm", tone === "light" ? "text-navy-200" : "text-slate-500")}>
        {all.map((c, i) => {
          const last = i === all.length - 1;
          return (
            <li key={`${c.label}-${i}`} className="flex items-center gap-2">
              {c.href && !last ? (
                <Link href={c.href} className={cn("relative hover:underline", tone === "light" ? "hover:text-white" : "hover:text-navy-900")}>
                  {c.label}
                  <LinkPendingIndicator className="inset-x-0 -bottom-1" />
                </Link>
              ) : (
                <span aria-current={last ? "page" : undefined} className={tone === "light" ? "text-white" : "text-navy-900"}>
                  {c.label}
                </span>
              )}
              {!last && <span aria-hidden="true">/</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
