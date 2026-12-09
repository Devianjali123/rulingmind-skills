"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Option } from "@/lib/validation/options";

/** Labelled admin form controls with inline, programmatically-associated errors. */

interface BaseProps {
  label: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  /** Marks fields whose changes always need approval (fees, dates, outcomes…). */
  sensitive?: boolean;
}

function Wrapper({ id, label, error, hint, required, className, sensitive, children }: BaseProps & { id: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium text-slate-800">
        {label}
        {required && <span className="text-red-700" aria-hidden="true">*</span>}
        {sensitive && (
          <span className="rounded bg-gold-100 px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-gold-900" title="Changes require approval">
            Approval
          </span>
        )}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="mt-0.5 text-xs text-slate-500">
          {hint}
        </p>
      )}
      <div className="mt-1">{children}</div>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

const aria = (id: string, error?: string, hint?: ReactNode) => ({
  "aria-invalid": error ? true : undefined,
  "aria-describedby": [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined,
});

export function TextInput({
  value,
  onChange,
  type = "text",
  maxLength,
  placeholder,
  disabled,
  autoComplete,
  ...base
}: BaseProps & { value: string; onChange: (v: string) => void; type?: string; maxLength?: number; placeholder?: string; disabled?: boolean; autoComplete?: string }) {
  const id = useId();
  return (
    <Wrapper id={id} {...base}>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={maxLength}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete={autoComplete}
        required={base.required}
        className={cn("admin-input", base.error && "border-red-500")}
        {...aria(id, base.error, base.hint)}
      />
    </Wrapper>
  );
}

export function TextArea({
  value,
  onChange,
  rows = 4,
  maxLength,
  disabled,
  ...base
}: BaseProps & { value: string; onChange: (v: string) => void; rows?: number; maxLength?: number; disabled?: boolean }) {
  const id = useId();
  return (
    <Wrapper id={id} {...base}>
      <textarea
        id={id}
        value={value}
        rows={rows}
        maxLength={maxLength}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={cn("admin-input font-normal", base.error && "border-red-500")}
        {...aria(id, base.error, base.hint)}
      />
    </Wrapper>
  );
}

export function Select({
  value,
  onChange,
  options,
  emptyLabel,
  disabled,
  ...base
}: BaseProps & { value: string; onChange: (v: string) => void; options: Option[]; emptyLabel?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <Wrapper id={id} {...base}>
      <select id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={cn("admin-input", base.error && "border-red-500")} {...aria(id, base.error, base.hint)}>
        {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Wrapper>
  );
}

export function Checkbox({ label, checked, onChange, hint, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-start gap-2.5">
      <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-400 accent-navy-900" aria-describedby={hint ? `${id}-hint` : undefined} />
      <div>
        <label htmlFor={id} className="text-sm font-medium text-slate-800">
          {label}
        </label>
        {hint && (
          <p id={`${id}-hint`} className="text-xs text-slate-500">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}

export function FormMessage({ kind, children }: { kind: "error" | "success" | "info"; children: ReactNode }) {
  const cls = { error: "border-red-300 bg-red-50 text-red-900", success: "border-emerald-300 bg-emerald-50 text-emerald-900", info: "border-navy-200 bg-navy-50 text-navy-900" }[kind];
  return (
    <div role={kind === "error" ? "alert" : "status"} className={cn("rounded-md border px-4 py-3 text-sm", cls)}>
      {children}
    </div>
  );
}

export function AdminButton({
  children,
  variant = "primary",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "gold" }) {
  const v = {
    primary: "bg-navy-900 text-white hover:bg-navy-700",
    secondary: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50",
    danger: "bg-red-700 text-white hover:bg-red-800",
    gold: "bg-gold-500 text-navy-950 hover:bg-gold-400",
  }[variant];
  return (
    <button type="button" {...props} className={cn("inline-flex h-9 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50", v, className)}>
      {children}
    </button>
  );
}

export function Card({ title, children, actions, className }: { title?: string; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-lg border border-slate-200 bg-white shadow-sm", className)}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3">
          {title && <h2 className="font-sans text-sm font-semibold uppercase tracking-wide text-slate-700">{title}</h2>}
          {actions}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}
