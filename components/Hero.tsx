import Image from "next/image";
import Button from "@/components/ui/Button";
import HeroVisual from "@/components/visuals/HeroVisual";
import type { ImageRef } from "@/types";

interface HeroProps {
  eyebrow?: string | null;
  heading: string;
  body: string;
  primaryCta?: { label: string; href: string } | null;
  secondaryCta?: { label: string; href: string } | null;
  /** Hero image from Admin → Pages → Home. Without one, the built-in illustration is shown. */
  image?: ImageRef | null;
}

/** Home page hero. All text, both buttons and the image are editable in Admin → Pages → Home. */
export default function Hero({ eyebrow, heading, body, primaryCta, secondaryCta, image }: HeroProps) {
  return (
    <section className="bg-brand-deep relative isolate overflow-hidden" aria-labelledby="hero-heading">
      <div aria-hidden="true" className="pattern-grid grid-fade absolute inset-0 -z-10" />
      <div aria-hidden="true" className="absolute -right-40 -top-40 -z-10 h-[36rem] w-[36rem] animate-drift rounded-full bg-azure-500/20 blur-3xl" />
      <div aria-hidden="true" className="absolute -bottom-48 left-1/4 -z-10 h-[28rem] w-[28rem] animate-drift rounded-full bg-gold-500/10 blur-3xl [animation-delay:-8s]" />

      <div className="container-page grid items-center gap-16 pb-28 pt-16 sm:pt-24 lg:grid-cols-12 lg:pb-36 lg:pt-28">
        <div className="lg:col-span-7">
          {eyebrow && <p className="eyebrow eyebrow-light animate-enter">{eyebrow}</p>}
          <h1 id="hero-heading" className="mt-6 text-4xl font-extrabold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-[3.75rem]">
            {heading}
          </h1>
          <p className="mt-6 max-w-2xl animate-enter text-lg leading-relaxed text-navy-100 [animation-delay:120ms] sm:text-xl">{body}</p>
          {(primaryCta || secondaryCta) && (
          <div className="mt-10 flex animate-enter flex-col gap-3 [animation-delay:220ms] sm:flex-row">
            {primaryCta && (
              <Button href={primaryCta.href} size="lg" variant="gold" arrow>
                {primaryCta.label}
              </Button>
            )}
            {secondaryCta && (
              <Button href={secondaryCta.href} size="lg" variant="outline-light">
                {secondaryCta.label}
              </Button>
            )}
          </div>
          )}
        </div>
        <div className="animate-enter [animation-delay:300ms] lg:col-span-5">
          {image ? (
            <Image
              src={image.src}
              alt={image.alt}
              width={960}
              height={720}
              priority
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="h-auto w-full rounded-3xl shadow-2xl shadow-navy-950/50"
            />
          ) : (
            <HeroVisual />
          )}
        </div>
      </div>
    </section>
  );
}
