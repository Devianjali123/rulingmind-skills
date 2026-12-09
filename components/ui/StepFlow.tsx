import type { LucideIcon } from "lucide-react";
import Reveal from "@/components/motion/Reveal";
import { cn } from "@/lib/utils";

export interface Step {
  title: string;
  body: string;
  icon: LucideIcon;
}

/** Numbered process steps with a connecting line; each step reveals in sequence. */
export default function StepFlow({ steps, tone = "light", columns = 3 }: { steps: Step[]; tone?: "light" | "dark"; columns?: 3 | 4 }) {
  const dark = tone === "dark";
  return (
    <ol className={cn("relative grid gap-5 sm:grid-cols-2", columns === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
      {steps.map((s, i) => (
        <Reveal as="li" key={s.title} delay={i % 4} className="relative">
          <div
            className={cn(
              "card-lift group relative h-full rounded-2xl p-6",
              dark ? "glass text-navy-100" : "border border-slate-200 bg-white shadow-[var(--shadow-card)]"
            )}
          >
            <div className="flex items-center justify-between">
              <span className={cn("icon-tile", dark ? "icon-tile-gold" : "")} aria-hidden="true">
                <s.icon className="h-6 w-6" strokeWidth={1.8} />
              </span>
              <span className={cn("font-display text-4xl font-extrabold tabular-nums", dark ? "text-white/15" : "text-navy-100")} aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
            </div>
            <h3 className={cn("mt-5 text-lg font-bold", dark && "text-white")}>
              <span className="sr-only">Step {i + 1}: </span>
              {s.title}
            </h3>
            <p className={cn("mt-2 text-sm leading-relaxed", dark ? "text-navy-200" : "text-slate-600")}>{s.body}</p>
          </div>
        </Reveal>
      ))}
    </ol>
  );
}
