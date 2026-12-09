import type { Metadata } from "next";
import NavigationEditor, { type NavDestination } from "@/components/admin/NavigationEditor";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/guard";
import { SYSTEM_PAGES } from "@/lib/content/page-defaults";
import { CONTENT_STATUSES } from "@/lib/validation/options";
import { query } from "@/lib/db";
import { getFooterState, getNavigationState } from "@/services/navigation";
import { getPublicSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Navigation" };

export default async function NavigationPage() {
  await requireAdminPage("navigation.manage");
  const [state, footer, settings, custom] = await Promise.all([
    getNavigationState(),
    getFooterState(),
    getPublicSettings(),
    query<{ slug: string; title: string; status: keyof typeof CONTENT_STATUSES }>("SELECT slug, title, status FROM pages WHERE page_kind = 'custom' ORDER BY title"),
  ]);
  const destinations: NavDestination[] = [
    ...Object.values(SYSTEM_PAGES)
      .filter((p) => !p.path.includes("…"))
      .map((p) => ({ href: p.path, label: p.label, group: "Built-in pages" })),
    { href: "/privacy/requests", label: "Privacy requests", group: "Built-in pages" },
    ...custom.map((p) => ({ href: `/${p.slug}`, label: p.title, group: "Custom pages", note: p.status === "published" ? undefined : `${CONTENT_STATUSES[p.status]}, hidden until published` })),
    { href: "@learner-login", label: "Learner Login (platform check)", group: "External services" },
    { href: "@internships", label: "Internships website (from Settings)", group: "External services", note: settings.internshipsUrl ? undefined : "not set" },
    { href: "@lms-help", label: "Learner login help (from Settings)", group: "External services", note: settings.lmsHelpUrl ? undefined : "not set" },
    { href: "@accessibility-email", label: "Accessibility feedback email (from Settings)", group: "External services", note: settings.accessibilityEmail ? undefined : "not set" },
  ];
  return (
    <>
      <PageHeader
        title="Main navigation"
        description="Menu items in the website header and mobile menu. Save a draft, check the preview, then publish. Page publication is separate: a menu item pointing to an unpublished page stays hidden until that page is published."
      />
      <NavigationEditor initial={state.editing} hasDraft={state.hasDraft} destinations={destinations} />

      <section aria-labelledby="footer-menu-h" className="mt-12 border-t border-slate-200 pt-8">
        <h2 id="footer-menu-h" className="text-xl font-bold text-navy-900">
          Footer menu
        </h2>
        <p className="mb-4 mt-1 max-w-3xl text-sm text-slate-600">
          Link columns in the website footer, on every public page.{" "}
          {footer.publishedIsDefault ? "The website currently shows the built-in footer below; publishing replaces it." : "The website shows the published footer."} Footer text, copyright holder and contact visibility are in Settings → Header and footer.
        </p>
        <NavigationEditor variant="footer" available={footer.available} initial={footer.editing} hasDraft={footer.hasDraft} destinations={destinations} />
      </section>
    </>
  );
}
