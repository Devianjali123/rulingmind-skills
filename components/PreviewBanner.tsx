import { Eye } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { CONTENT_STATUSES } from "@/lib/validation/options";

/** Sticky notice on admin previews: what is shown, and a link back to the editor. */
export default function PreviewBanner({ source, status, editorHref, children }: { source: "saved" | "pending_revision"; status: string; editorHref: string; children?: ReactNode }) {
  return (
    <div role="note" className="sticky top-[4.75rem] z-40 border-y border-gold-400 bg-gold-50 text-sm text-navy-950">
      <div className="container-page flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <Eye className="h-4 w-4" aria-hidden="true" /> Preview, not visible to the public
        </span>
        <span>
          {source === "pending_revision" ? "Showing changes waiting for approval." : `Showing the last saved version (status: ${CONTENT_STATUSES[status as keyof typeof CONTENT_STATUSES] ?? status}).`}
          {children}
        </span>
        <Link href={editorHref} className="ml-auto font-semibold underline">
          Back to the editor
        </Link>
      </div>
    </div>
  );
}
