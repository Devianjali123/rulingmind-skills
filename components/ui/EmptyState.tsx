import { CircleAlert, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export default function EmptyState({
  title,
  children,
  action,
  tone = "neutral",
  className,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  tone?: "neutral" | "error";
  className?: string;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className={cn(
        "rounded-2xl border border-dashed px-6 py-14 text-center",
        tone === "error" ? "border-red-300 bg-red-50" : "border-navy-200 bg-white/80",
        className
      )}
    >
      <span className={cn("icon-tile mx-auto mb-5 animate-float", tone === "error" && "bg-none bg-red-600")} aria-hidden="true">
        {tone === "error" ? <CircleAlert className="h-6 w-6" /> : <Sparkles className="h-6 w-6" strokeWidth={1.8} />}
      </span>
      <h3 className="font-display text-lg font-semibold text-navy-900">{title}</h3>
      {children && <div className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600">{children}</div>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
