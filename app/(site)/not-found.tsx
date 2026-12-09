import type { Metadata } from "next";
import NotFoundContent from "@/components/NotFoundContent";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

/** notFound() from a page inside (site) — e.g. an unknown custom page or course. The (site) layout already provides the site chrome. */
export default function SiteNotFound() {
  return <NotFoundContent />;
}
