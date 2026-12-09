import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import Logo from "@/components/Logo";
import LinkPendingIndicator from "@/components/ui/LinkPendingIndicator";
import { cn, copyrightYears } from "@/lib/utils";
import type { PublicFooterColumn } from "@/services/navigation";
import type { PublicSettings } from "@/services/settings";
import type { CategorySummary } from "@/types";
import { LEARNER_LOGIN_PATH } from "@/lib/content/links";
import { SITE } from "@/utils/constants";

interface FooterProps {
  settings: PublicSettings;
  categories: CategorySummary[];
  /** Published footer menu (Admin → Navigation → Footer menu), already resolved for visitors. */
  columns: PublicFooterColumn[];
}

type FooterLink = { label: string; href: string; external?: boolean };

const DEFAULT_DESCRIPTION = `Practical technology learning for individuals, teams and colleges. An endorsed learning division of ${SITE.masterBrand}.`;

/**
 * Site footer. Columns and links come from the published footer menu; text
 * and visibility from Settings → Header and footer. Legal entity details are
 * shown only once they are entered (confirmed) in Site settings.
 */
export default function Footer({ settings, categories, columns: menu }: FooterProps) {
  const columns: { title: string; links: FooterLink[] }[] = menu
    .map((col) => ({
      title: col.title,
      links: [
        ...(col.autoCategories ? categories.filter((c) => c.course_count > 0).slice(0, 6).map((c) => ({ label: c.name, href: `/courses?category=${c.slug}` })) : []),
        ...col.links.map((l) => ({ ...l, external: l.href === LEARNER_LOGIN_PATH || /^https?:/.test(l.href) })),
      ],
    }))
    .filter((col) => col.links.length > 0);
  const showContact = settings.footerShowContact && (settings.contactEmail || settings.contactPhone);
  const showSocial = settings.footerShowSocial && settings.social.length > 0;

  return (
    <footer className="bg-brand-deep relative isolate overflow-hidden text-navy-100" aria-labelledby="footer-heading">
      <div aria-hidden="true" className="pattern-grid grid-fade absolute inset-0 -z-10 opacity-60" />
      <h2 id="footer-heading" className="sr-only">
        Footer
      </h2>
      <div className="h-1 bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600" aria-hidden="true" />
      <div className="container-page py-16">
        <div className={cn("grid gap-x-8 gap-y-12 sm:grid-cols-2", columns.length >= 4 ? "lg:grid-cols-6" : columns.length === 3 ? "lg:grid-cols-5" : "lg:grid-cols-4")}>
          <div className="sm:col-span-2">
            <Logo tone="light" />
            <p className="mt-6 max-w-sm text-sm leading-relaxed text-navy-200">
              {settings.footerDescription ?? DEFAULT_DESCRIPTION}
            </p>
            <p className="mt-4 text-sm font-semibold tracking-wide text-gold-300">{settings.footerTagline ?? SITE.tagline}</p>
            {showContact && (
              <ul className="mt-6 space-y-1 text-sm">
                {settings.contactEmail && (
                  <li>
                    <a href={`mailto:${settings.contactEmail}`} className="hover:text-white">
                      {settings.contactEmail}
                    </a>
                  </li>
                )}
                {settings.contactPhone && (
                  <li>
                    <a href={`tel:${settings.contactPhone.replace(/\s+/g, "")}`} className="hover:text-white">
                      {settings.contactPhone}
                    </a>
                  </li>
                )}
              </ul>
            )}
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="font-sans text-sm font-semibold uppercase tracking-wider text-white">{col.title}</h3>
              <ul className="mt-3 space-y-1">
                {col.links.map((link) => (
                  <li key={`${col.title}-${link.label}`}>
                    {link.external || link.href.startsWith("mailto:") ? (
                      <a href={link.href} rel="noopener noreferrer" className="group inline-flex min-h-8 items-center gap-1 py-1 text-sm text-navy-200 transition-all duration-300 hover:translate-x-1 hover:text-white">
                        {link.label}
                        {link.external && (
                          <>
                            <ArrowUpRight className="h-3.5 w-3.5 opacity-60 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden="true" />
                            <span className="sr-only"> (opens external site)</span>
                          </>
                        )}
                      </a>
                    ) : (
                      <Link href={link.href} className="relative inline-flex min-h-8 items-center py-1 text-sm text-navy-200 transition-all duration-300 hover:translate-x-1 hover:text-white">
                        {link.label}
                        <LinkPendingIndicator className="inset-x-0 bottom-0.5" />
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-white/10 pt-8 text-xs text-navy-300 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <p>
              &copy; {copyrightYears(2026)} {settings.copyrightHolder ?? settings.legalEntityName ?? SITE.masterBrand}. All rights reserved.
            </p>
            {settings.legalRegistration && <p>{settings.legalRegistration}</p>}
          </div>
          {showSocial && (
            <ul className="flex flex-wrap gap-4" aria-label="Social channels">
              {settings.social.map((s) => (
                <li key={s.label}>
                  <a href={s.href} rel="noopener noreferrer me" className="hover:text-white">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </footer>
  );
}
