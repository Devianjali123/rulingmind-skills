import type { LucideIcon } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import Breadcrumbs, { type Crumb } from "@/components/ui/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import Button from "@/components/ui/Button";
import type { ImageRef } from "@/types";
import { SITE } from "@/utils/constants";

interface PageHeroProps {
  eyebrow?: string;
  title: string;
  lede?: string | null;
  breadcrumbs?: Crumb[];
  /** Icon shown in the decorative artwork on large screens. */
  icon?: LucideIcon;
  /** Optional hero button (editable in Admin → Pages). */
  cta?: { label: string; href: string } | null;
  /** Optional second hero button (editable in Admin → Pages). */
  secondaryCta?: { label: string; href: string } | null;
  /** Hero image (Admin → Pages). Replaces the decorative icon artwork when set. */
  image?: ImageRef | null;
  children?: ReactNode;
}

/** Inner-page header band (one H1 per page) with breadcrumb structured data. */
export default function PageHero({ eyebrow, title, lede, breadcrumbs, icon: Icon, cta, secondaryCta, image, children }: PageHeroProps) {
  const side = Boolean(image || Icon);
  return (
    <section className="bg-brand-deep relative isolate overflow-hidden">
      {breadcrumbs && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [{ label: "Home", href: "/" }, ...breadcrumbs].map((c, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: c.label,
              ...(c.href ? { item: new URL(c.href, SITE.url).toString() } : {}),
            })),
          }}
        />
      )}
      <div aria-hidden="true" className="pattern-grid grid-fade absolute inset-0 -z-10" />
      <div aria-hidden="true" className="absolute -right-32 -top-48 -z-10 h-[30rem] w-[30rem] animate-drift rounded-full bg-azure-500/20 blur-3xl" />

      <div className="container-page grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-12">
        <div className={side ? (image ? "lg:col-span-7" : "lg:col-span-8") : "lg:col-span-12"}>
          {breadcrumbs && <Breadcrumbs items={breadcrumbs} tone="light" />}
          {eyebrow && <p className="eyebrow eyebrow-light mt-6 animate-enter">{eyebrow}</p>}
          <h1 className="mt-4 max-w-4xl text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">{title}</h1>
          {lede && <p className="mt-5 max-w-3xl animate-enter text-lg leading-relaxed text-navy-100 [animation-delay:120ms]">{lede}</p>}
          {(cta || secondaryCta) && (
            <div className="mt-8 flex animate-enter flex-col gap-3 [animation-delay:200ms] sm:flex-row">
              {cta && (
                <Button href={cta.href} variant="gold" size="lg" arrow>
                  {cta.label}
                </Button>
              )}
              {secondaryCta && (
                <Button href={secondaryCta.href} variant="outline-light" size="lg">
                  {secondaryCta.label}
                </Button>
              )}
            </div>
          )}
          {children && <div className="mt-8 animate-enter [animation-delay:200ms]">{children}</div>}
        </div>
        {image ? (
          <div className="animate-enter [animation-delay:200ms] lg:col-span-5">
            <Image src={image.src} alt={image.alt} width={960} height={640} priority sizes="(min-width: 1024px) 40vw, 100vw" className="h-auto w-full rounded-2xl shadow-2xl shadow-navy-950/50" />
          </div>
        ) : Icon && (
          <div aria-hidden="true" className="relative hidden h-56 lg:col-span-4 lg:block">
            <div className="absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10" />
            <div className="absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-gold-400/30" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <div className="glass flex h-24 w-24 animate-float items-center justify-center rounded-3xl text-white shadow-2xl shadow-navy-950/50">
                <Icon className="h-11 w-11" strokeWidth={1.5} />
              </div>
            </div>
            <span className="absolute left-[18%] top-[18%] h-3 w-3 animate-float-slow rounded-full bg-gold-400" />
            <span className="absolute bottom-[16%] right-[20%] h-2 w-2 animate-float rounded-full bg-azure-300" />
            <span className="absolute right-[14%] top-[30%] h-1.5 w-1.5 rounded-full bg-white/60" />
          </div>
        )}
      </div>
    </section>
  );
}
