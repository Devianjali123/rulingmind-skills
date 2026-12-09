import Link from "next/link";
import LinkPendingIndicator from "@/components/ui/LinkPendingIndicator";
import { cn } from "@/lib/utils";

/**
 * Text wordmark used until the approved RULINGMIND Skills logo lockup is
 * supplied (handoff §6: do not redraw the RM mark). Replace with the official
 * SVG lockup when the logo pack is provided — see docs/SETUP-INPUTS.md.
 */
export default function Logo({ tone = "dark", className }: { tone?: "dark" | "light"; className?: string }) {
  const light = tone === "light";
  return (
    <Link href="/" className={cn("group relative inline-flex flex-col leading-none", className)} aria-label="RULINGMIND Skills — home">
      <span className={cn("font-display text-xl font-extrabold tracking-[0.08em]", light ? "text-white" : "text-navy-900")}>
        RULINGMIND
      </span>
      <span className="mt-1 flex items-center gap-2">
        <span className="h-px w-5 bg-gold-500 transition-all duration-500 group-hover:w-8" aria-hidden="true" />
        <span className={cn("text-[0.7rem] font-semibold uppercase tracking-[0.32em]", light ? "text-gold-300" : "text-navy-600")}>
          Skills
        </span>
      </span>
      <LinkPendingIndicator className="inset-x-0 -bottom-2" />
    </Link>
  );
}
