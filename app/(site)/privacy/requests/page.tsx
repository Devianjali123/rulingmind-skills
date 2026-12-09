import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PrivacyRequestForm } from "@/components/forms/EnquiryForms";
import PageHero from "@/components/ui/PageHero";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Privacy requests",
  description: "Access, correct or erase your personal data, withdraw consent or raise a grievance.",
  path: "/privacy/requests",
});

export default function PrivacyRequestsPage() {
  return (
    <>
      <PageHero
        breadcrumbs={[{ label: "Privacy notice", href: "/privacy" }, { label: "Privacy requests" }]}
        eyebrow="Your data, your rights"
        icon={ShieldCheck}
        title="Make a privacy request"
        lede="Ask for a summary of your data, correct or erase it, withdraw marketing consent, nominate someone to act for you, or raise a grievance."
      />
      <section className="bg-white py-14">
        <div className="container-page grid gap-12 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <PrivacyRequestForm />
          </div>
          <aside className="space-y-4 text-sm text-slate-600">
            <div className="rounded-xl bg-navy-50 p-6">
              <h2 className="text-base font-bold">What happens next</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5">
                <li>Withdrawal of marketing consent is applied straight away.</li>
                <li>For other requests we may contact you to confirm your identity before we act.</li>
                <li>You will receive a reference number to quote in any follow-up.</li>
              </ul>
            </div>
            <p>
              Read our <Link href="/privacy" className="font-semibold text-navy-800 underline decoration-gold-500 underline-offset-2">privacy notice</Link> for details of how we use personal data.
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}
