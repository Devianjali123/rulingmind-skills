import Reveal from "@/components/motion/Reveal";
import Button from "@/components/ui/Button";

interface CtaSectionProps {
  title: string;
  body?: string;
  primary: { label: string; href: string };
  secondary?: { label: string; href: string };
}

export default function CtaSection({ title, body, primary, secondary }: CtaSectionProps) {
  return (
    <section className="py-20" aria-labelledby="cta-heading">
      <div className="container-page">
        <Reveal variant="zoom" className="bg-brand-deep relative isolate overflow-hidden rounded-3xl px-6 py-14 sm:px-12 sm:py-16 lg:flex lg:items-center lg:justify-between lg:gap-12">
          <div aria-hidden="true" className="pattern-grid grid-fade absolute inset-0 -z-10" />
          <div aria-hidden="true" className="absolute -right-24 -top-24 -z-10 h-80 w-80 animate-drift rounded-full bg-azure-500/25 blur-3xl" />
          <div aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-gold-400 to-gold-600" />
          <div className="relative max-w-2xl">
            <h2 id="cta-heading" className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {title}
            </h2>
            {body && <p className="mt-4 text-lg text-navy-100">{body}</p>}
          </div>
          <div className="relative mt-8 flex flex-col gap-3 sm:flex-row lg:mt-0 lg:shrink-0">
            <Button href={primary.href} size="lg" variant="gold" arrow>
              {primary.label}
            </Button>
            {secondary && (
              <Button href={secondary.href} size="lg" variant="outline-light">
                {secondary.label}
              </Button>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
