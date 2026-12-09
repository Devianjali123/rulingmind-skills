import SiteShell from "@/components/SiteShell";

/** Shared public-site chrome for every route in the (site) group. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
