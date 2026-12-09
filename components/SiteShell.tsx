import type { ReactNode } from "react";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { getActiveCategories } from "@/services/catalogue";
import { getPublicFooter, getPublicNavigation } from "@/services/navigation";
import { getPublicSettings } from "@/services/settings";
import type { CategorySummary } from "@/types";

/** Public site chrome: skip link, header, main landmark, footer. */
export default async function SiteShell({ children }: { children: ReactNode }) {
  const settings = await getPublicSettings();
  const loadCategories = async (): Promise<CategorySummary[]> => {
    if (!settings.available) return [];
    try {
      return await getActiveCategories();
    } catch {
      return [];
    }
  };
  // Independent lookups run in parallel.
  const [navigation, footer, categories] = await Promise.all([getPublicNavigation(settings), getPublicFooter(settings), loadCategories()]);
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-navy-900 focus:px-4 focus:py-3 focus:text-white"
      >
        Skip to main content
      </a>
      <Navbar navigation={navigation} loginLabel={settings.loginLabel ?? "Learner Login"} />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <Footer settings={settings} categories={categories} columns={footer} />
    </>
  );
}
