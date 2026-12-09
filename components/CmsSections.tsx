import Image from "next/image";
import Reveal from "@/components/motion/Reveal";
import Button from "@/components/ui/Button";
import RichText from "@/components/ui/RichText";
import { cn } from "@/lib/utils";
import type { CmsSection } from "@/types";

/** Renders published CMS page sections (alternating white / light-navy bands). */
export default function CmsSections({ sections }: { sections: CmsSection[] }) {
  return (
    <>
      {sections.map((s, i) => (
        <section key={s.id} id={s.anchor ?? undefined} className={cn("py-16 sm:py-20", i % 2 ? "bg-brand-soft" : "bg-white")}>
          <div className={cn("container-page grid gap-10", s.image && "lg:grid-cols-2 lg:items-center")}>
            <Reveal variant={s.image ? "left" : "up"} className="max-w-3xl">
              {s.heading && <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{s.heading}</h2>}
              <RichText text={s.body} className="mt-4" />
              {s.ctaLabel && s.ctaHref && (
                <Button href={s.ctaHref} className="mt-6" arrow>
                  {s.ctaLabel}
                </Button>
              )}
            </Reveal>
            {s.image && (
              <Reveal variant="right" className="group zoom-frame rounded-2xl shadow-[var(--shadow-card-hover)]">
                <Image src={s.image.src} alt={s.image.alt} width={960} height={640} sizes="(min-width: 1024px) 50vw, 100vw" className="h-auto w-full object-cover" />
              </Reveal>
            )}
          </div>
        </section>
      ))}
    </>
  );
}
