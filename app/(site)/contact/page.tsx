import { ClipboardList, LogIn, MessageSquare, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm, LearnerEnquiryForm } from "@/components/forms/EnquiryForms";
import Reveal from "@/components/motion/Reveal";
import PageSections from "@/components/sections/PageSections";
import PageHero from "@/components/ui/PageHero";
import { pageMetadata } from "@/lib/seo";
import { getEnquiryProgrammeOptions } from "@/services/catalogue";
import { LEARNER_LOGIN_PATH } from "@/lib/content/links";
import { getPublishedPage } from "@/services/cms-pages";
import { pageView } from "@/services/page-view";
import { getPublicSettings } from "@/services/settings";
import LinkPendingIndicator from "@/components/ui/LinkPendingIndicator";

type SP = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublishedPage("contact");
  return pageMetadata({
    title: page?.seoTitle ?? "Contact",
    description: page?.seoDescription ?? "Contact RULINGMIND Skills about courses, team training, college programmes or anything else.",
    path: "/contact",
  });
}

export default async function ContactPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const form = sp.form === "learner" ? "learner" : "general";
  const course = typeof sp.course === "string" ? sp.course : undefined;
  const [cms, settings] = await Promise.all([getPublishedPage("contact"), getPublicSettings()]);
  const v = pageView("contact", cms, settings);
  const programmeOptions = form === "learner" ? await getEnquiryProgrammeOptions().catch(() => []) : [];

  const tab = (active: boolean) =>
    `relative inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition-all duration-300 hover:-translate-y-0.5 ${active ? "bg-navy-900 text-white shadow-md shadow-navy-900/20" : "bg-white text-navy-900 ring-1 ring-slate-300 hover:ring-navy-900"}`;

  return (
    <>
      <PageHero
        breadcrumbs={[{ label: "Contact" }]}
        eyebrow={v.eyebrow ?? undefined}
        icon={MessageSquare}
        title={v.heading}
        lede={v.body}
        cta={v.cta}
        secondaryCta={v.secondaryCta}
        image={v.heroImage}
      />

      <section className="bg-brand-soft py-16" aria-label="Contact options">
        <div className="container-page grid gap-12 lg:grid-cols-3">
          <Reveal id="enquiry" className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[var(--shadow-card)] sm:p-10 lg:col-span-2">
            <div className="flex flex-wrap gap-2" role="navigation" aria-label="Choose a form">
              <Link href="/contact#enquiry" className={tab(form === "general")} aria-current={form === "general" ? "page" : undefined}>
                General enquiry
                <LinkPendingIndicator />
              </Link>
              <Link href="/contact?form=learner#enquiry" className={tab(form === "learner")} aria-current={form === "learner" ? "page" : undefined}>
                Course enquiry
                <LinkPendingIndicator />
              </Link>
              <Link href="/corporate-training#enquiry" className={tab(false)}>
                Team training
                <LinkPendingIndicator />
              </Link>
              <Link href="/college-partnerships#enquiry" className={tab(false)}>
                College programme
                <LinkPendingIndicator />
              </Link>
            </div>
            <h2 className="mt-8 text-2xl font-bold">{form === "learner" ? "Course enquiry" : "Send us a message"}</h2>
            <div className="mt-6">
              {form === "learner" ? <LearnerEnquiryForm programmeOptions={programmeOptions} defaultProgramme={course} /> : <ContactForm />}
            </div>
          </Reveal>

          <aside className="space-y-6" aria-label="Other ways to reach us">
            <div className="card-lift group rounded-2xl border border-slate-200 bg-white p-6 shadow-[var(--shadow-card)]">
              <span className="icon-tile icon-tile-light h-10 w-10" aria-hidden="true">
                <LogIn className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <h2 className="mt-4 text-lg font-bold">Already a learner?</h2>
              <p className="mt-2 text-sm text-slate-600">Course access, progress and certificates are in RULINGMIND Learn.</p>
              <a href={LEARNER_LOGIN_PATH} className="mt-2 inline-flex min-h-8 items-center py-1 text-sm font-semibold text-navy-800 underline decoration-gold-500 underline-offset-4">
                Learner Login
              </a>
              {settings.lmsHelpUrl && (
                <a href={settings.lmsHelpUrl} rel="noopener noreferrer" className="ml-4 inline-flex min-h-8 items-center py-1 text-sm font-semibold text-navy-800 underline decoration-gold-500 underline-offset-4">
                  Login help
                </a>
              )}
            </div>
            {settings.internshipsUrl && (
              <div className="card-lift group rounded-2xl border border-slate-200 bg-white p-6 shadow-[var(--shadow-card)]">
                <span className="icon-tile icon-tile-light h-10 w-10" aria-hidden="true">
                  <ClipboardList className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <h2 className="mt-4 text-lg font-bold">Looking for an internship?</h2>
                <p className="mt-2 text-sm text-slate-600">Internship opportunities and applications are on our separate internships website.</p>
                <a href={settings.internshipsUrl} rel="noopener noreferrer" className="mt-2 inline-flex min-h-8 items-center py-1 text-sm font-semibold text-navy-800 underline decoration-gold-500 underline-offset-4">
                  Go to Internships
                </a>
              </div>
            )}
            <div className="card-lift group rounded-2xl border border-slate-200 bg-white p-6 shadow-[var(--shadow-card)]">
              <span className="icon-tile icon-tile-light h-10 w-10" aria-hidden="true">
                <ShieldCheck className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <h2 className="mt-4 text-lg font-bold">Your personal data</h2>
              <p className="mt-2 text-sm text-slate-600">To access, correct or erase your data, withdraw consent or raise a grievance:</p>
              <Link href="/privacy/requests" className="relative mt-2 inline-flex min-h-8 items-center py-1 text-sm font-semibold text-navy-800 underline decoration-gold-500 underline-offset-4">
                Make a privacy request
                <LinkPendingIndicator />
              </Link>
            </div>
          </aside>
        </div>
      </section>
      <PageSections sections={v.sections} settings={settings} offset={1} />
    </>
  );
}
