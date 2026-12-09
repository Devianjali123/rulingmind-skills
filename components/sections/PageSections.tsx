import { ChevronDown, CircleCheck, ExternalLink, Mail, MapPin, MessageSquare, Navigation, Phone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import ArticleCard from "@/components/ArticleCard";
import JsonLd from "@/components/JsonLd";
import CourseCard from "@/components/courses/CourseCard";
import { CollegeEnquiryForm, ContactForm, CorporateEnquiryForm, LearnerEnquiryForm } from "@/components/forms/EnquiryForms";
import Reveal from "@/components/motion/Reveal";
import { iconFor } from "@/components/sections/icons";
import Button from "@/components/ui/Button";
import FeatureCard from "@/components/ui/FeatureCard";
import RichText from "@/components/ui/RichText";
import StepFlow from "@/components/ui/StepFlow";
import { mapDirectionsUrl, mapEmbedUrl, resolveHref } from "@/lib/content/links";
import { cn } from "@/lib/utils";
import { getCoursesByTypes, getEnquiryProgrammeOptions, getFeaturedCourses, searchCourses } from "@/services/catalogue";
import { listArticles } from "@/services/insights";
import type { PublicSettings } from "@/services/settings";
import type { CmsSection, CourseCardData } from "@/types";
import LinkPendingIndicator from "@/components/ui/LinkPendingIndicator";

type Tone = "white" | "soft" | "navy" | "gold";
interface Ctx {
  settings: PublicSettings;
  defaultProgramme?: string;
}

const BG: Record<Tone, string> = {
  white: "bg-white",
  soft: "bg-brand-soft",
  navy: "bg-brand-deep relative isolate overflow-hidden text-white",
  gold: "bg-gold-50",
};

const COLS: Record<number, string> = { 1: "", 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4", 5: "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5" };
const cols = (n: number | null, count: number) => COLS[Math.min(5, Math.max(1, n ?? Math.min(count, 4)))];

/**
 * Renders CMS page sections (published, previewed or built-in defaults).
 * Each type has its own layout; "auto" backgrounds alternate white / light blue.
 */
/** `offset`: position of the first section on the page, when a page renders its sections in more than one group (keeps ids unique). */
export default function PageSections({ sections, settings, defaultProgramme, startSoft = false, offset = 0 }: { sections: CmsSection[]; settings: PublicSettings; defaultProgramme?: string; startSoft?: boolean; offset?: number }) {
  let alt = startSoft ? 1 : 0;
  const ctx: Ctx = { settings, defaultProgramme };
  return (
    <>
      {sections.map((s, i) => {
        let tone: Tone;
        if (s.background !== "auto") tone = s.background;
        else if (s.type === "hero") tone = "navy";
        else if (s.type === "cta") tone = "white";
        else tone = alt++ % 2 ? "soft" : "white";
        return <Section key={s.id} s={s} tone={tone} hid={`sec-${i + offset}-h`} ctx={ctx} first={i + offset === 0} />;
      })}
    </>
  );
}

function Section({ s, tone, hid, ctx, first }: { s: CmsSection; tone: Tone; hid: string; ctx: Ctx; first: boolean }) {
  switch (s.type) {
    case "hero":
      return <HeroBand s={s} tone={tone} hid={hid} ctx={ctx} />;
    case "features":
      return <Features s={s} tone={tone} hid={hid} ctx={ctx} first={first} />;
    case "services":
      return <Services s={s} tone={tone} hid={hid} ctx={ctx} />;
    case "stats":
      return <Stats s={s} tone={tone} hid={hid} />;
    case "steps":
      return <Steps s={s} tone={tone} hid={hid} ctx={ctx} />;
    case "faq":
      return <Faq s={s} tone={tone} hid={hid} />;
    case "checklist":
      return <Checklist s={s} tone={tone} hid={hid} ctx={ctx} />;
    case "panels":
      return <Panels s={s} hid={hid} ctx={ctx} />;
    case "cta":
      return <Cta s={s} tone={tone} hid={hid} ctx={ctx} />;
    case "contact":
      return <Contact s={s} tone={tone} hid={hid} ctx={ctx} />;
    case "form":
      return <FormBlock s={s} tone={tone} hid={hid} ctx={ctx} />;
    case "courses":
      return <Courses s={s} tone={tone} hid={hid} ctx={ctx} />;
    case "insights":
      return <Insights s={s} tone={tone} hid={hid} ctx={ctx} />;
    default:
      return <TextImage s={s} tone={tone} hid={hid} ctx={ctx} />;
  }
}

/* ───────── shared pieces ───────── */

function Shell({ s, tone, hid, children, className, label }: { s: CmsSection; tone: Tone; hid: string; children: React.ReactNode; className?: string; label?: string }) {
  return (
    <section
      id={s.anchor ?? undefined}
      className={cn(BG[tone], "py-20 sm:py-24", s.anchor && "scroll-mt-24", className)}
      aria-labelledby={s.heading ? hid : undefined}
      aria-label={s.heading ? undefined : (label ?? s.eyebrow ?? undefined)}
    >
      {tone === "navy" && <div aria-hidden="true" className="pattern-grid grid-fade absolute inset-0 -z-10" />}
      {children}
    </section>
  );
}

function Header({ s, tone, hid, center, children }: { s: CmsSection; tone: Tone; hid: string; center?: boolean; children?: React.ReactNode }) {
  const dark = tone === "navy";
  if (!s.heading && !s.eyebrow && !s.body) return null;
  return (
    <div className={cn("max-w-3xl", center && "mx-auto text-center")}>
      {s.eyebrow && <p className={cn("eyebrow", dark && "eyebrow-light")}>{s.eyebrow}</p>}
      {s.heading && (
        <h2 id={hid} className={cn("mt-3 text-3xl font-bold tracking-tight sm:text-4xl", dark && "text-white")}>
          {s.heading}
        </h2>
      )}
      {s.body && <RichText text={s.body} className={cn("mt-4 text-lg", dark && "prose-rm-invert")} />}
      {children}
    </div>
  );
}

function SectionButton({ s, ctx, tone, className }: { s: CmsSection; ctx: Ctx; tone: Tone; className?: string }) {
  const href = resolveHref(s.ctaHref, ctx.settings);
  if (!s.ctaLabel || !href) return null;
  return (
    <Button href={href} variant={tone === "navy" ? "gold" : "primary"} className={cn("mt-8", className)} arrow>
      {s.ctaLabel}
    </Button>
  );
}

/** Items whose link is a Settings token that is not configured are left out. */
function liveItems(s: CmsSection, ctx: Ctx) {
  return s.content.items.flatMap((it) => {
    const href = it.href ? resolveHref(it.href, ctx.settings) : null;
    if (it.href && !href) return [];
    return [{ ...it, href }];
  });
}

/* ───────── blocks ───────── */

function TextImage({ s, tone, hid, ctx }: { s: CmsSection; tone: Tone; hid: string; ctx: Ctx }) {
  const imageLeft = s.content.imagePosition === "left";
  return (
    <Shell s={s} tone={tone} hid={hid}>
      <div className={cn("container-page grid gap-12", s.image && "lg:grid-cols-2 lg:items-center")}>
        <Reveal variant={s.image ? (imageLeft ? "right" : "left") : "up"} className={cn(s.image && imageLeft && "lg:order-2")}>
          <Header s={s} tone={tone} hid={hid} />
          <SectionButton s={s} ctx={ctx} tone={tone} />
        </Reveal>
        {s.image && (
          <Reveal variant={imageLeft ? "left" : "right"} className="group zoom-frame rounded-2xl shadow-[var(--shadow-card-hover)]">
            <Image src={s.image.src} alt={s.image.alt} width={960} height={640} sizes="(min-width: 1024px) 50vw, 100vw" className="h-auto w-full object-cover" />
          </Reveal>
        )}
      </div>
    </Shell>
  );
}

function HeroBand({ s, tone, hid, ctx }: { s: CmsSection; tone: Tone; hid: string; ctx: Ctx }) {
  const secondary = resolveHref(s.content.secondaryHref, ctx.settings);
  return (
    <Shell s={s} tone={tone} hid={hid}>
      <div aria-hidden="true" className="absolute -right-24 -top-24 -z-10 h-96 w-96 animate-drift rounded-full bg-azure-500/20 blur-3xl" />
      <div className="container-page">
        <Reveal className="max-w-3xl">
          {s.eyebrow && <p className={cn("eyebrow", tone === "navy" && "eyebrow-light")}>{s.eyebrow}</p>}
          <h2 id={hid} className={cn("mt-3 text-4xl font-bold tracking-tight sm:text-5xl", tone === "navy" && "text-white")}>
            {s.heading}
          </h2>
          {s.body && <RichText text={s.body} className={cn("mt-5 text-lg", tone === "navy" && "prose-rm-invert")} />}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <SectionButton s={s} ctx={ctx} tone={tone} className="mt-0" />
            {s.content.secondaryLabel && secondary && (
              <Button href={secondary} variant={tone === "navy" ? "outline-light" : "outline"}>
                {s.content.secondaryLabel}
              </Button>
            )}
          </div>
        </Reveal>
      </div>
    </Shell>
  );
}

function Features({ s, tone, hid, ctx, first }: { s: CmsSection; tone: Tone; hid: string; ctx: Ctx; first: boolean }) {
  const items = liveItems(s, ctx);
  if (!items.length) return null;
  const layout = s.content.layout ?? "grid";

  if (layout === "overlap" && first) {
    return (
      <section id={s.anchor ?? undefined} className="relative z-10 -mt-16 pb-6" aria-label={s.heading ?? "Choose your route"}>
        <div className="container-page">
          <ul className={cn("grid gap-5", cols(s.content.columns, items.length))}>
            {items.map((it, i) => (
              <Reveal as="li" key={i} delay={i}>
                <FeatureCard icon={iconFor(it.icon)} title={it.title ?? ""} href={it.href ?? undefined} cta={it.cta ?? undefined} headingLevel="h2" tone={i === 0 ? "gold" : "default"}>
                  {it.body}
                </FeatureCard>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>
    );
  }

  if (layout === "split") {
    return (
      <Shell s={s} tone={tone} hid={hid}>
        <div className="container-page grid gap-12 lg:grid-cols-2 lg:items-center">
          <Reveal variant="left">
            <Header s={s} tone={tone} hid={hid} />
            <SectionButton s={s} ctx={ctx} tone={tone} />
          </Reveal>
          <ul className="grid gap-4 sm:grid-cols-2">
            {items.map((it, i) => (
              <Reveal as="li" key={i} delay={i} className="card-lift group relative rounded-2xl border border-slate-200 bg-white p-6 shadow-[var(--shadow-card)]">
                <span className="icon-tile icon-tile-light h-10 w-10" aria-hidden="true">
                  {(() => {
                    const Icon = iconFor(it.icon);
                    return <Icon className="h-5 w-5" strokeWidth={1.8} />;
                  })()}
                </span>
                <h3 className="mt-4 font-display text-base font-semibold text-navy-900">
                  {it.href ? (
                    <ItemLink href={it.href} className="after:absolute after:inset-0 after:rounded-2xl">
                      {it.title}
                    </ItemLink>
                  ) : (
                    it.title
                  )}
                </h3>
                {it.body && <p className="mt-1 text-sm text-slate-600">{it.body}</p>}
              </Reveal>
            ))}
          </ul>
        </div>
      </Shell>
    );
  }

  return (
    <Shell s={s} tone={tone} hid={hid}>
      <div className="container-page">
        <Reveal className={cn(s.ctaLabel && "flex flex-col gap-6 md:flex-row md:items-end md:justify-between")}>
          <Header s={s} tone={tone} hid={hid} />
          {s.ctaLabel && <SectionButton s={s} ctx={ctx} tone={tone} className="mt-0 shrink-0" />}
        </Reveal>
        <ul className={cn("grid gap-5", (s.heading || s.body) && "mt-12", cols(s.content.columns, items.length))}>
          {items.map((it, i) =>
            layout === "tiles" ? (
              <Reveal as="li" key={i} delay={i}>
                <Tile icon={iconFor(it.icon)} title={it.title ?? ""} body={it.body} href={it.href} cta={it.cta} />
              </Reveal>
            ) : (
              <Reveal as="li" key={i} delay={i}>
                <FeatureCard icon={iconFor(it.icon)} title={it.title ?? ""} href={it.href ?? undefined} cta={it.cta ?? undefined} tone={tone === "navy" ? "light" : i === 0 ? "gold" : "default"}>
                  {it.body}
                </FeatureCard>
              </Reveal>
            )
          )}
        </ul>
      </div>
    </Shell>
  );
}

function ItemLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const external = /^(https?:|mailto:)/.test(href);
  return external ? (
    <a href={href} rel="noopener noreferrer" className={cn("focus-visible:outline-none", className)}>
      {children}
    </a>
  ) : (
    <Link href={href} className={cn("focus-visible:outline-none", className)}>
      {children}
      <LinkPendingIndicator />
    </Link>
  );
}

function Tile({ icon: Icon, title, body, href, cta }: { icon: ReturnType<typeof iconFor>; title: string; body: string | null; href: string | null; cta: string | null }) {
  const inner = (
    <>
      <span aria-hidden="true" className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-azure-50 transition-transform duration-500 group-hover:scale-150" />
      <span className="icon-tile relative" aria-hidden="true">
        <Icon className="h-6 w-6" strokeWidth={1.8} />
      </span>
      <span className="relative mt-5 font-display text-base font-bold leading-snug text-navy-900">{title}</span>
      {body && <span className="relative mt-2 text-sm leading-relaxed text-slate-600">{body}</span>}
      {href && (
        <span className="relative mt-auto pt-4 text-sm font-semibold text-navy-700 group-hover:text-navy-900">
          {cta ?? "Learn more"} <span aria-hidden="true">→</span>
        </span>
      )}
    </>
  );
  const cls = "card-lift group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-[var(--shadow-card)]";
  return href ? (
    <ItemLink href={href} className={cls}>
      {inner}
    </ItemLink>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

function Services({ s, tone, hid, ctx }: { s: CmsSection; tone: Tone; hid: string; ctx: Ctx }) {
  const items = liveItems(s, ctx);
  if (!items.length) return null;
  return (
    <Shell s={s} tone={tone} hid={hid}>
      <div className="container-page grid gap-12 lg:grid-cols-2 lg:items-center">
        <Reveal variant="left">
          <Header s={s} tone={tone} hid={hid} />
          <SectionButton s={s} ctx={ctx} tone={tone} />
        </Reveal>
        <ul className="space-y-4">
          {items.map((it, i) => {
            const Icon = iconFor(it.icon);
            return (
              <Reveal as="li" key={i} delay={i} className="card-lift group relative flex gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-[var(--shadow-card)]">
                <span className={cn("icon-tile shrink-0", i === 0 && "icon-tile-gold")} aria-hidden="true">
                  <Icon className="h-6 w-6" strokeWidth={1.8} />
                </span>
                <div>
                  <h3 className="font-display text-base font-semibold text-navy-900">
                    {it.href ? (
                      <ItemLink href={it.href} className="after:absolute after:inset-0 after:rounded-2xl">
                        {it.title}
                        {/^https?:/.test(it.href) && <ExternalLink className="ml-1.5 inline h-3.5 w-3.5 align-baseline text-slate-400" aria-label="(opens another website)" />}
                      </ItemLink>
                    ) : (
                      it.title
                    )}
                  </h3>
                  {it.body && <p className="mt-1 text-sm text-slate-600">{it.body}</p>}
                </div>
              </Reveal>
            );
          })}
        </ul>
      </div>
    </Shell>
  );
}

function Stats({ s, tone, hid }: { s: CmsSection; tone: Tone; hid: string }) {
  const items = s.content.items.filter((it) => it.value && it.title);
  if (!items.length) return null;
  const dark = tone === "navy";
  return (
    <Shell s={s} tone={tone} hid={hid}>
      <div className="container-page">
        <Reveal>
          <Header s={s} tone={tone} hid={hid} center />
        </Reveal>
        <dl className={cn("grid gap-5", (s.heading || s.body) && "mt-12", cols(s.content.columns, items.length))}>
          {items.map((it, i) => (
            <Reveal key={i} delay={i} variant="zoom" className={cn("flex flex-col rounded-2xl p-6 text-center", dark ? "glass" : "border border-slate-200 bg-white shadow-[var(--shadow-card)]")}>
              <dt className={cn("order-2 mt-2 text-sm font-medium", dark ? "text-navy-200" : "text-slate-600")}>{it.title}</dt>
              <dd className={cn("font-display text-4xl font-extrabold tabular-nums", dark ? "text-gold-300" : "text-navy-900")}>{it.value}</dd>
            </Reveal>
          ))}
        </dl>
      </div>
    </Shell>
  );
}

function Steps({ s, tone, hid, ctx }: { s: CmsSection; tone: Tone; hid: string; ctx: Ctx }) {
  const items = s.content.items.filter((it) => it.title);
  if (!items.length) return null;
  const columns = s.content.columns === 4 || (!s.content.columns && items.length % 4 === 0) ? 4 : 3;
  return (
    <Shell s={s} tone={tone} hid={hid}>
      <div className="container-page">
        <Reveal>
          <Header s={s} tone={tone} hid={hid} />
        </Reveal>
        <div className="mt-12">
          <StepFlow steps={items.map((it) => ({ title: it.title ?? "", body: it.body ?? "", icon: iconFor(it.icon) }))} tone={tone === "navy" ? "dark" : "light"} columns={columns} />
        </div>
        <SectionButton s={s} ctx={ctx} tone={tone} className="mt-10" />
      </div>
    </Shell>
  );
}

function Faq({ s, tone, hid }: { s: CmsSection; tone: Tone; hid: string }) {
  const items = s.content.items.filter((it) => it.title && it.body);
  if (!items.length) return null;
  return (
    <Shell s={s} tone={tone} hid={hid}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: items.map((it) => ({ "@type": "Question", name: it.title, acceptedAnswer: { "@type": "Answer", text: it.body } })),
        }}
      />
      <div className="container-page grid gap-12 lg:grid-cols-3">
        <Reveal variant="left">
          <Header s={s} tone={tone} hid={hid} />
        </Reveal>
        <div className="space-y-3 lg:col-span-2">
          {items.map((it, i) => (
            <Reveal key={i} delay={Math.min(i, 6)}>
              <details className="faq-item group rounded-2xl border border-slate-200 bg-white shadow-[var(--shadow-card)] transition-shadow duration-300 open:shadow-[var(--shadow-card-hover)]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-6 py-5 font-display text-base font-semibold text-navy-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">
                  {it.title}
                  <ChevronDown className="h-5 w-5 shrink-0 text-navy-600 transition-transform duration-300 group-open:rotate-180" aria-hidden="true" />
                </summary>
                <RichText text={it.body} className="px-6 pb-6 text-sm [&>p:first-child]:mt-0" />
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </Shell>
  );
}

function Checklist({ s, tone, hid, ctx }: { s: CmsSection; tone: Tone; hid: string; ctx: Ctx }) {
  const items = s.content.items.filter((it) => it.title);
  if (!items.length) return null;
  const dark = tone === "navy";
  return (
    <Shell s={s} tone={tone} hid={hid}>
      <div className="container-page grid gap-12 lg:grid-cols-2 lg:items-start">
        <Reveal variant="left">
          <Header s={s} tone={tone} hid={hid} />
          <SectionButton s={s} ctx={ctx} tone={tone} />
        </Reveal>
        <ul className="grid gap-3">
          {items.map((it, i) => (
            <Reveal as="li" key={i} delay={Math.min(i, 6)} className={cn("group flex gap-3 rounded-xl p-4", dark ? "glass" : "border border-slate-200 bg-white shadow-[var(--shadow-card)]")}>
              <CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-gold-600 transition-transform duration-300 group-hover:scale-110" aria-hidden="true" />
              <div>
                <p className={cn("font-semibold", dark ? "text-white" : "text-navy-900")}>{it.title}</p>
                {it.body && <p className={cn("mt-1 text-sm", dark ? "text-navy-200" : "text-slate-600")}>{it.body}</p>}
              </div>
            </Reveal>
          ))}
        </ul>
      </div>
    </Shell>
  );
}

function Panels({ s, hid, ctx }: { s: CmsSection; hid: string; ctx: Ctx }) {
  const items = liveItems(s, ctx);
  if (!items.length) return null;
  return (
    <section id={s.anchor ?? undefined} className="py-12" aria-labelledby={s.heading ? hid : undefined} aria-label={s.heading ? undefined : "Highlights"}>
      <div className="container-page">
        {s.heading && (
          <h2 id={hid} className="mb-8 text-3xl font-bold tracking-tight sm:text-4xl">
            {s.heading}
          </h2>
        )}
        <div className={cn("grid gap-6", items.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2")}>
          {items.map((it, i) => {
            const Icon = iconFor(it.icon);
            const dark = i === 0;
            const H = s.heading ? "h3" : "h2";
            return (
              <Reveal
                key={i}
                variant={i === 0 ? "left" : "right"}
                className={cn("group relative isolate overflow-hidden rounded-3xl p-10 sm:p-12", dark ? "bg-brand-deep text-white" : "border border-slate-200 bg-white shadow-[var(--shadow-card)]")}
              >
                {dark && <div aria-hidden="true" className="pattern-grid grid-fade absolute inset-0 -z-10" />}
                <Icon
                  aria-hidden="true"
                  className={cn("absolute -bottom-6 -right-6 -z-10 h-48 w-48 transition-transform duration-700 group-hover:-rotate-6 group-hover:scale-110", dark ? "text-white/[0.06]" : "text-navy-50")}
                  strokeWidth={1}
                />
                {it.value && <p className={cn("eyebrow", dark && "eyebrow-light")}>{it.value}</p>}
                <H className={cn("mt-4 text-2xl font-bold sm:text-3xl", dark && "text-white")}>{it.title}</H>
                {it.body && <p className={cn("mt-4 max-w-lg", dark ? "text-navy-100" : "text-slate-600")}>{it.body}</p>}
                {it.href && it.cta && (
                  <Button href={it.href} variant={dark ? "gold" : "primary"} className="mt-8" arrow>
                    {it.cta}
                  </Button>
                )}
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Cta({ s, tone, hid, ctx }: { s: CmsSection; tone: Tone; hid: string; ctx: Ctx }) {
  const primary = resolveHref(s.ctaHref, ctx.settings);
  const secondary = resolveHref(s.content.secondaryHref, ctx.settings);
  if (!s.heading || !s.ctaLabel || !primary) return null;
  return (
    <section id={s.anchor ?? undefined} className={cn(BG[tone === "navy" ? "white" : tone], "py-20")} aria-labelledby={hid}>
      <div className="container-page">
        <Reveal variant="zoom" className="bg-brand-deep relative isolate overflow-hidden rounded-3xl px-6 py-14 sm:px-12 sm:py-16 lg:flex lg:items-center lg:justify-between lg:gap-12">
          <div aria-hidden="true" className="pattern-grid grid-fade absolute inset-0 -z-10" />
          <div aria-hidden="true" className="absolute -right-24 -top-24 -z-10 h-80 w-80 animate-drift rounded-full bg-azure-500/25 blur-3xl" />
          <div aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-gold-400 to-gold-600" />
          <div className="relative max-w-2xl">
            {s.eyebrow && <p className="eyebrow eyebrow-light">{s.eyebrow}</p>}
            <h2 id={hid} className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {s.heading}
            </h2>
            {s.body && <RichText text={s.body} className="prose-rm-invert mt-4 text-lg" />}
          </div>
          <div className="relative mt-8 flex flex-col gap-3 sm:flex-row lg:mt-0 lg:shrink-0">
            <Button href={primary} size="lg" variant="gold" arrow>
              {s.ctaLabel}
            </Button>
            {s.content.secondaryLabel && secondary && (
              <Button href={secondary} size="lg" variant="outline-light">
                {s.content.secondaryLabel}
              </Button>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Contact({ s, tone, hid, ctx }: { s: CmsSection; tone: Tone; hid: string; ctx: Ctx }) {
  const st = ctx.settings;
  const mapOn = st.mapEnabled && !!st.mapQuery;
  const hasDetails = !!(st.contactEmail || st.contactPhone || st.contactAddress);
  const directions = (style: "gold" | "outline") =>
    mapOn && (
      <a
        href={mapDirectionsUrl(st.mapQuery!)}
        rel="noopener noreferrer"
        className={cn(
          "inline-flex min-h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-all duration-300 hover:-translate-y-0.5",
          style === "gold" ? "mt-6 bg-gold-500 text-navy-950 hover:bg-gold-400" : "mt-4 text-navy-900 ring-1 ring-slate-300 hover:ring-navy-900",
        )}
      >
        <Navigation className="h-4 w-4" aria-hidden="true" />
        Get directions
        <span className="sr-only">(opens Google Maps)</span>
      </a>
    );
  return (
    <Shell s={s} tone={tone} hid={hid} label="Contact details and location">
      <div className="container-page">
        <Reveal>
          <Header s={s} tone={tone} hid={hid} />
        </Reveal>
        <div className={cn("grid gap-6 lg:grid-cols-5", (s.heading || s.body) && "mt-10")}>
          {hasDetails ? (
            <Reveal variant="left" className="bg-brand-deep rounded-3xl p-8 text-navy-100 shadow-[var(--shadow-card)] lg:col-span-2">
              <h3 className="text-lg font-bold text-white">Contact details</h3>
              <dl className="mt-5 space-y-4 text-sm">
                {st.contactEmail && (
                  <div className="flex gap-3">
                    <Mail className="mt-0.5 h-5 w-5 shrink-0 text-gold-300" aria-hidden="true" />
                    <div>
                      <dt className="text-navy-300">Email</dt>
                      <dd>
                        <a href={`mailto:${st.contactEmail}`} className="font-medium text-white hover:underline">
                          {st.contactEmail}
                        </a>
                      </dd>
                    </div>
                  </div>
                )}
                {st.contactPhone && (
                  <div className="flex gap-3">
                    <Phone className="mt-0.5 h-5 w-5 shrink-0 text-gold-300" aria-hidden="true" />
                    <div>
                      <dt className="text-navy-300">Phone</dt>
                      <dd>
                        <a href={`tel:${st.contactPhone.replace(/[^\d+]/g, "")}`} className="font-medium text-white hover:underline">
                          {st.contactPhone}
                        </a>
                      </dd>
                    </div>
                  </div>
                )}
                {st.contactAddress && (
                  <div className="flex gap-3">
                    <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-gold-300" aria-hidden="true" />
                    <div>
                      <dt className="text-navy-300">Address</dt>
                      <dd className="whitespace-pre-line text-white">{st.contactAddress}</dd>
                    </div>
                  </div>
                )}
              </dl>
              {directions("gold")}
            </Reveal>
          ) : (
            // No verified contact details yet: a compact note instead of a large, mostly empty card.
            // The full card above appears automatically once details are entered in Settings.
            <Reveal variant="left" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[var(--shadow-card)] lg:col-span-2 lg:self-start">
              <div className="flex gap-4">
                <span className="icon-tile icon-tile-light h-10 w-10 shrink-0" aria-hidden="true">
                  <MessageSquare className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <div>
                  <h3 className="text-lg font-bold text-navy-900">Get in touch</h3>
                  <p className="mt-1 text-sm text-slate-600">Please use the enquiry form. Our team reviews every message.</p>
                  <Link href="/contact#enquiry" className="relative mt-2 inline-flex min-h-8 items-center py-1 text-sm font-semibold text-navy-800 underline decoration-gold-500 underline-offset-4">
                    Go to the enquiry form
                    <LinkPendingIndicator className="inset-x-0 bottom-0.5" />
                  </Link>
                  {directions("outline")}
                </div>
              </div>
            </Reveal>
          )}
          <Reveal variant="right" className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[var(--shadow-card)] lg:col-span-3">
            {mapOn ? (
              <iframe
                src={mapEmbedUrl(st.mapQuery!)}
                title={`Map showing ${st.mapQuery}`}
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                className="block aspect-[4/3] h-full min-h-72 w-full border-0 sm:aspect-[16/10]"
              />
            ) : (
              <div className="grid h-full min-h-72 place-items-center bg-brand-soft p-8 text-center">
                <div>
                  <span className="icon-tile mx-auto" aria-hidden="true">
                    <MapPin className="h-6 w-6" strokeWidth={1.8} />
                  </span>
                  <p className="mt-4 font-display font-semibold text-navy-900">Location map</p>
                  <p className="mt-1 max-w-sm text-sm text-slate-600">Our office location will be shown here once it has been confirmed.</p>
                </div>
              </div>
            )}
          </Reveal>
        </div>
      </div>
    </Shell>
  );
}

async function FormBlock({ s, tone, hid, ctx }: { s: CmsSection; tone: Tone; hid: string; ctx: Ctx }) {
  const kind = s.content.form ?? "general";
  const programmeOptions = kind === "learner" ? await getEnquiryProgrammeOptions().catch(() => []) : [];
  const form =
    kind === "corporate" ? (
      <CorporateEnquiryForm />
    ) : kind === "college" ? (
      <CollegeEnquiryForm />
    ) : kind === "learner" ? (
      <LearnerEnquiryForm programmeOptions={programmeOptions} defaultProgramme={ctx.defaultProgramme} />
    ) : (
      <ContactForm defaultType={kind === "projects" ? "projects" : undefined} />
    );
  return (
    <Shell s={{ ...s, anchor: s.anchor ?? "enquiry" }} tone={tone === "navy" ? "soft" : tone} hid={hid} label="Enquiry form">
      <div className="container-page grid gap-12 lg:grid-cols-5">
        <Reveal variant="left" className="lg:col-span-2">
          <Header s={s} tone="white" hid={hid} />
          {s.content.note && <p className="mt-6 rounded-lg border-l-2 border-gold-500 bg-gold-50 p-4 text-sm text-slate-700">{s.content.note}</p>}
        </Reveal>
        <Reveal variant="right" className="lg:col-span-3">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[var(--shadow-card)] sm:p-10">{form}</div>
        </Reveal>
      </div>
    </Shell>
  );
}

async function Courses({ s, tone, hid, ctx }: { s: CmsSection; tone: Tone; hid: string; ctx: Ctx }) {
  const limit = s.content.limit ?? 6;
  let items: CourseCardData[] = [];
  try {
    if (!ctx.settings.available) items = [];
    else if (s.content.source === "workshops_projects") items = await getCoursesByTypes(["workshop", "project"], limit);
    else if (s.content.source === "corporate") items = await getCoursesByTypes(["corporate_programme"], limit);
    else if (s.content.source === "latest") items = (await searchCourses({ page: 1 })).items.slice(0, limit);
    else items = await getFeaturedCourses(limit);
  } catch {
    items = [];
  }
  if (!items.length) return null; // never show an empty or invented catalogue
  return (
    <Shell s={s} tone={tone} hid={hid} label="Programmes">
      <div className="container-page">
        <Reveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <Header s={s} tone={tone} hid={hid} />
          <SectionButton s={s} ctx={ctx} tone={tone} className="mt-0 shrink-0" />
        </Reveal>
        <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((c, i) => (
            <Reveal as="li" key={c.id} delay={i % 3}>
              <CourseCard course={c} />
            </Reveal>
          ))}
        </ul>
      </div>
    </Shell>
  );
}

async function Insights({ s, tone, hid, ctx }: { s: CmsSection; tone: Tone; hid: string; ctx: Ctx }) {
  let items: Awaited<ReturnType<typeof listArticles>>["items"] = [];
  try {
    items = ctx.settings.available ? (await listArticles({ page: 1 })).items.slice(0, s.content.limit ?? 3) : [];
  } catch {
    items = [];
  }
  if (!items.length) return null;
  return (
    <Shell s={s} tone={tone} hid={hid} label="Latest insights">
      <div className="container-page">
        <Reveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <Header s={s} tone={tone} hid={hid} />
          <SectionButton s={s} ctx={ctx} tone={tone} className="mt-0 shrink-0" />
        </Reveal>
        <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((a, i) => (
            <Reveal as="li" key={a.slug} delay={i % 3}>
              <ArticleCard article={a} />
            </Reveal>
          ))}
        </ul>
      </div>
    </Shell>
  );
}
