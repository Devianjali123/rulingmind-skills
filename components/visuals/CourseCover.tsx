import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = [
  "from-navy-900 via-navy-800 to-azure-700",
  "from-navy-950 via-navy-900 to-navy-600",
  "from-azure-700 via-navy-800 to-navy-950",
  "from-navy-900 via-azure-700 to-navy-800",
] as const;

/**
 * Generated cover artwork for a course or article without an uploaded image:
 * brand gradient, grid texture and the topic icon. Purely decorative.
 */
export default function CourseCover({ icon: Icon, tone = 0, label, className }: { icon: LucideIcon; tone?: 0 | 1 | 2 | 3; label?: string; className?: string }) {
  return (
    <div aria-hidden="true" className={cn("zoom-frame relative aspect-[16/9] w-full", className)}>
      <div className={cn("absolute inset-0 bg-gradient-to-br", TONES[tone])}>
        <div className="pattern-grid absolute inset-0 opacity-70" />
        <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-azure-400/25 blur-2xl" />
        <div className="absolute -bottom-12 left-6 h-36 w-36 rounded-full bg-gold-400/15 blur-2xl" />
        <svg className="absolute inset-0 h-full w-full text-white/10" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" fill="none">
          <circle cx="250" cy="90" r="58" stroke="currentColor" />
          <circle cx="250" cy="90" r="86" stroke="currentColor" strokeDasharray="3 6" />
          <path d="M0 140 C 80 110, 160 170, 320 120" stroke="currentColor" />
        </svg>
        <div className="absolute left-6 top-1/2 flex -translate-y-1/2 items-center gap-4">
          <span className="glass inline-flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-xl shadow-navy-950/30">
            <Icon className="h-8 w-8" strokeWidth={1.6} />
          </span>
          {label && <span className="max-w-[10rem] text-xs font-semibold uppercase tracking-[0.18em] text-white/70">{label}</span>}
        </div>
      </div>
    </div>
  );
}
