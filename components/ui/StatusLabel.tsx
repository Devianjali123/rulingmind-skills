import { cn } from "@/lib/utils";

const TONES = {
  green: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  amber: "bg-amber-50 text-amber-900 ring-amber-600/25",
  slate: "bg-slate-100 text-slate-700 ring-slate-500/20",
  navy: "bg-navy-50 text-navy-800 ring-navy-600/20",
  red: "bg-red-50 text-red-800 ring-red-600/20",
  gold: "bg-gold-50 text-gold-900 ring-gold-600/30",
} as const;

export type StatusTone = keyof typeof TONES;

/** Text + colour status pill (never colour alone). */
export default function StatusLabel({ tone, children, className }: { tone: StatusTone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset", TONES[tone], className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {children}
    </span>
  );
}

export const AVAILABILITY_TONE: Record<string, StatusTone> = { open: "green", interest_only: "amber", closed: "slate" };
