import { Scale } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import PageSections from "@/components/sections/PageSections";
import PageHero from "@/components/ui/PageHero";
import { formatDate } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";
import { getPublishedPage } from "@/services/cms-pages";
import { getPublicSettings } from "@/services/settings";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublishedPage("terms");
  return pageMetadata({ title: page?.seoTitle ?? "Terms of Use", description: page?.seoDescription ?? "Terms of use for the RULINGMIND Skills website: using the site, programme information, enquiries and links to other RULINGMIND services.", path: "/terms" });
}

/** Default terms text until approved terms are published through the CMS (page “terms”). */
export default async function TermsPage() {
  const [page, settings] = await Promise.all([getPublishedPage("terms"), getPublicSettings()]);
  return (
    <>
      <PageHero breadcrumbs={[{ label: "Terms of use" }]} eyebrow={page?.heroEyebrow ?? "Legal"} icon={Scale} title={page?.heroHeading ?? "Terms of use"} lede={page?.heroBody ?? null} image={page?.heroImage} />
      {page?.sections.length ? (
        <>
          <p className="container-page pt-8 text-sm text-slate-600">Last updated {formatDate(page.publishedAt ?? page.updatedAt, { day: "numeric", month: "long", year: "numeric" })}</p>
          <PageSections sections={page.sections} settings={settings} />
        </>
      ) : (
        <div className="container-page max-w-3xl py-14">
          <p role="note" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <strong>Draft.</strong> These terms are awaiting approval by RULINGMIND&apos;s legal reviewer and will be replaced by the approved version
            before launch.
          </p>
          <div className="prose-rm mt-8">
            <h2>Using this website</h2>
            <p>
              This website provides information about RULINGMIND Skills programmes and lets you send enquiries. Please use it lawfully and do not
              attempt to disrupt it, gain unauthorised access, or submit false or harmful information.
            </p>
            <h2>Programme information</h2>
            <p>
              We aim to keep programme details accurate and up to date. Programme information on this website is not an offer of enrolment. Enrolment,
              fees and any cancellation or refund terms are confirmed with you directly before you commit.
            </p>
            <h2>No payments on this website</h2>
            <p>This website does not take payments.</p>
            <h2>Other websites</h2>
            <p>
              Learner sign-in, course access and certificates are provided through RULINGMIND Learn, and internships through a separate website. Their
              own terms apply.
            </p>
            <h2>Your personal data</h2>
            <p>
              See our <Link href="/privacy">privacy notice</Link>.
            </p>
            <h2>Contact</h2>
            <p>
              Questions about these terms? <Link href="/contact">Contact us</Link>.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
