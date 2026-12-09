import { LifeBuoy, LogIn, RefreshCw } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import Reveal from "@/components/motion/Reveal";
import Button from "@/components/ui/Button";
import PageHero from "@/components/ui/PageHero";
import { isLearningPlatformReachable } from "@/services/lms-status";
import { getPublicSettings } from "@/services/settings";

export const metadata: Metadata = {
  title: "Learner Login",
  robots: { index: false, follow: true },
};

const DEFAULT_MESSAGE =
  "RULINGMIND Learn, where enrolled learners sign in to their courses, cannot be reached right now. This is usually temporary. Please try again in a few minutes.";

/**
 * Learner Login: sends visitors to the learning platform when it responds, and
 * otherwise explains that it is temporarily unavailable (never a blank page or
 * an unrelated destination).
 */
export default async function LearnerLoginPage() {
  await connection();
  const settings = await getPublicSettings();
  if (await isLearningPlatformReachable(settings.lmsUrl)) redirect(settings.lmsUrl);

  return (
    <>
      <PageHero breadcrumbs={[{ label: "Learner Login" }]} eyebrow="Learner Login" icon={LogIn} title="The learning platform is temporarily unavailable" lede={settings.lmsUnavailableMessage ?? DEFAULT_MESSAGE} />
      <section className="py-16 sm:py-20" aria-labelledby="lms-options-heading">
        <div className="container-page max-w-3xl">
          <Reveal className="rounded-3xl border border-slate-200 bg-white p-8 shadow-[var(--shadow-card)] sm:p-10">
            <h2 id="lms-options-heading" className="text-2xl font-bold">
              What you can do
            </h2>
            <ul className="mt-6 space-y-4 text-slate-700">
              <li className="flex gap-3">
                <RefreshCw className="mt-0.5 h-5 w-5 shrink-0 text-gold-600" aria-hidden="true" />
                Try again in a few minutes. We check the platform each time you select Learner Login.
              </li>
              <li className="flex gap-3">
                <LifeBuoy className="mt-0.5 h-5 w-5 shrink-0 text-gold-600" aria-hidden="true" />
                If it keeps happening, contact us and mention that RULINGMIND Learn could not be reached.
              </li>
            </ul>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button href="/learner-login" external arrow>
                Try again
              </Button>
              <Button href="/contact" variant="outline">
                Contact us
              </Button>
              {settings.lmsHelpUrl && (
                <Button href={settings.lmsHelpUrl} variant="outline">
                  Login help
                </Button>
              )}
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
