import type { LucideIcon } from "lucide-react";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import LinkPendingIndicator from "@/components/ui/LinkPendingIndicator";

interface FeatureCardProps {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
  href?: string;
  cta?: string;
  tone?: "default" | "gold" | "light";
  headingLevel?: "h2" | "h3";
  className?: string;
}

/** Card with an animated icon tile; the whole card is clickable when `href` is given. */
export default function FeatureCard({ icon: Icon, title, children, href, cta, tone = "default", headingLevel = "h3", className }: FeatureCardProps) {
  const H = headingLevel;
  const external = href ? /^https?:\/\//.test(href) : false;
  return (
    <div className={cn("card-lift group relative flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-7 shadow-[var(--shadow-card)]", className)}>
      <span className={cn("icon-tile", tone === "gold" && "icon-tile-gold", tone === "light" && "icon-tile-light")} aria-hidden="true">
        <Icon className="h-6 w-6" strokeWidth={1.8} />
      </span>
      <H className="mt-6 text-lg font-bold leading-snug">
        {href ? (
          external ? (
            <a href={href} rel="noopener noreferrer" className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none">
              {title}
            </a>
          ) : (
            <Link href={href} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none">
              {title}
              <LinkPendingIndicator className="inset-x-6 bottom-2" />
            </Link>
          )
        ) : (
          title
        )}
      </H>
      <div className="mt-2 text-sm leading-relaxed text-slate-600">{children}</div>
      {href && cta && (
        <p className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-semibold text-navy-700 group-hover:text-navy-900" aria-hidden="true">
          {cta}
          <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
        </p>
      )}
    </div>
  );
}
