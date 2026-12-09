import type { Metadata } from "next";
import NotFoundContent from "@/components/NotFoundContent";
import SiteShell from "@/components/SiteShell";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

/** URLs that match no route at all (rendered outside the (site) layout, so it adds the site chrome itself). */
export default function NotFound() {
  return (
    <SiteShell>
      <NotFoundContent />
    </SiteShell>
  );
}
