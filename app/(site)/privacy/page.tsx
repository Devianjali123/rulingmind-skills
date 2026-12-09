import { Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import PageSections from "@/components/sections/PageSections";
import PageHero from "@/components/ui/PageHero";
import { formatDate } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";
import { getPublishedPage } from "@/services/cms-pages";
import { getNumberSetting, getPublicSettings } from "@/services/settings";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublishedPage("privacy");
  return pageMetadata({ title: page?.seoTitle ?? "Privacy Notice", description: page?.seoDescription ?? "How RULINGMIND Skills collects, uses, keeps and protects personal data from this website, and how to exercise your privacy rights.", path: "/privacy" });
}

async function retention() {
  try {
    return {
      enquiryMonths: await getNumberSetting("retention.enquiry_months", 24),
      spamDays: await getNumberSetting("retention.spam_days", 30),
      logMonths: await getNumberSetting("retention.security_log_months", 13),
    };
  } catch {
    return { enquiryMonths: 24, spamDays: 30, logMonths: 13 };
  }
}

/**
 * Default privacy notice describing what this website actually does. Once the
 * approved notice is published through the CMS (page “privacy”), it replaces
 * this text. This is NOT a statement of legal compliance.
 */
export default async function PrivacyPage() {
  const [page, s, r] = await Promise.all([getPublishedPage("privacy"), getPublicSettings(), retention()]);
  return (
    <>
      <PageHero breadcrumbs={[{ label: "Privacy notice" }]} eyebrow={page?.heroEyebrow ?? "Privacy"} icon={Lock} title={page?.heroHeading ?? "Privacy notice"} lede={page?.heroBody ?? null} image={page?.heroImage} />
      {page?.sections.length ? (
        <>
          <p className="container-page pt-8 text-sm text-slate-600">Last updated {formatDate(page.publishedAt ?? page.updatedAt, { day: "numeric", month: "long", year: "numeric" })}</p>
          <PageSections sections={page.sections} settings={s} />
        </>
      ) : (
        <div className="container-page max-w-3xl py-14">
          <p role="note" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <strong>Draft notice (version {s.noticeVersion}).</strong> This notice describes how this website handles personal data. It is being finalised
            and is subject to review by RULINGMIND&apos;s legal and privacy reviewer.
          </p>
          <div className="prose-rm mt-8">
            <h2>Who we are</h2>
            <p>
              This website is operated by RULINGMIND Skills
              {s.legalEntityName ? `, a division of ${s.legalEntityName}` : ""}. For this notice, &ldquo;we&rdquo; means RULINGMIND Skills. We act as the
              Data Fiduciary for personal data collected through this website, under India&apos;s Digital Personal Data Protection Act, 2023 (DPDP Act).
            </p>

            <h2>What we collect</h2>
            <ul>
              <li>
                <strong>Enquiry forms:</strong> your name and email address; optionally your phone number; for organisations and colleges, the
                organisation name and the details you give about your training needs; and your message.
              </li>
              <li>
                <strong>Consent records:</strong> what you agreed to, when, and which version of this notice was shown.
              </li>
              <li>
                <strong>Security data:</strong> a keyed one-way hash of your IP address, used to prevent abuse and spam. We do not store your raw IP
                address with your enquiry.
              </li>
            </ul>
            <p>We ask only for what we need to respond. Please do not send confidential business information, employee lists or sensitive personal data.</p>

            <h2>Why we use it</h2>
            <ul>
              <li>To respond to your enquiry and discuss suitable programmes — you acknowledge this when you submit a form.</li>
              <li>To send you occasional updates about programmes and events — only if you separately opt in. This consent is optional and you can withdraw it at any time.</li>
              <li>To keep this website secure and prevent misuse.</li>
            </ul>

            <h2>Cookies</h2>
            <p>
              Public pages of this website do not set analytics or advertising cookies. A strictly necessary session cookie is used only when RULINGMIND
              staff sign in to the administration area. If analytics are introduced, this notice will be updated and you will be asked for consent where
              required.
            </p>

            <h2>Who we share it with</h2>
            <p>
              Your enquiry is seen only by authorised RULINGMIND Skills staff. Service providers that host this website or deliver our email process data
              on our behalf under contract. We do not sell personal data.
            </p>

            <h2>How long we keep it</h2>
            <ul>
              <li>Enquiries are anonymised {r.enquiryMonths} months after they are closed, or after the last activity on them if they were never closed.</li>
              <li>Submissions identified as spam are deleted after {r.spamDays} days.</li>
              <li>Security and activity logs are kept for {r.logMonths} months.</li>
              <li>If you ask us to erase your data, we remove your contact details and message, keeping only a one-way hash as evidence that we handled your consent and request.</li>
            </ul>

            <h2>Your rights</h2>
            <p>Under the DPDP Act you can ask us to:</p>
            <ul>
              <li>give you a summary of the personal data we process about you;</li>
              <li>correct, complete or update your personal data;</li>
              <li>erase your personal data, unless we must keep it by law;</li>
              <li>withdraw your consent — as easily as you gave it;</li>
              <li>address a grievance about how we handled your data; and</li>
              <li>nominate another person to exercise your rights if you die or are unable to.</li>
            </ul>
            <p>
              Make a request using our <Link href="/privacy/requests">privacy request form</Link>. We may need to verify your identity before acting.
            </p>

            <h2>Grievances</h2>
            {s.grievanceOfficer || s.grievanceEmail ? (
              <p>
                Contact {s.grievanceOfficer ?? "our grievance contact"}
                {s.grievanceEmail && (
                  <>
                    {" "}at <a href={`mailto:${s.grievanceEmail}`}>{s.grievanceEmail}</a>
                  </>
                )}
                , or use the <Link href="/privacy/requests">privacy request form</Link>.
              </p>
            ) : (
              <p>
                Use the <Link href="/privacy/requests">privacy request form</Link> and choose &ldquo;Raise a grievance&rdquo;.
              </p>
            )}
            <p>If you are not satisfied with our response, you may complain to the Data Protection Board of India.</p>

            <h2>Children</h2>
            <p>
              This website is intended for adults. If you are under 18, please ask a parent or lawful guardian to contact us on your behalf.
            </p>

            <h2>Changes to this notice</h2>
            <p>We will update the version number above when this notice changes. The version you saw is recorded with any consent you give.</p>
          </div>
        </div>
      )}
    </>
  );
}
