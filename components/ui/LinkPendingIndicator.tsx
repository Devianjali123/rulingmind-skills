"use client";

import { useLinkStatus } from "next/link";
import { cn } from "@/lib/utils";

/**
 * Immediate feedback for a clicked <Link> whose route is still loading (Next.js `useLinkStatus`).
 * Must be rendered inside a <Link> that is positioned (relative). Always rendered at a fixed size and
 * only faded in, so it never shifts layout; the short delay keeps fast navigations free of flicker.
 * Decorative (aria-hidden): the page change itself is what assistive technology announces.
 */
export default function LinkPendingIndicator({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-x-3 bottom-1 h-0.5 overflow-hidden rounded-full opacity-0 transition-opacity duration-150",
        pending && "opacity-80 delay-100",
        className
      )}
    >
      <span className={cn("block h-full w-full rounded-full bg-current", pending && "motion-safe:animate-link-pending")} />
    </span>
  );
}
