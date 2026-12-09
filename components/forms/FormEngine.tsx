"use client";

import "@/lib/validation/zod-setup";
import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { ZodType } from "zod";
import { cn } from "@/lib/utils";
import type { Option } from "@/lib/validation/options";

export type FieldDef = {
  name: string;
  label: string;
  type: "text" | "email" | "tel" | "textarea" | "select" | "checkbox";
  required?: boolean;
  options?: Option[];
  placeholderOption?: string;
  hint?: string;
  autoComplete?: string;
  maxLength?: number;
  rows?: number;
  span?: "full" | "half";
  /** Rich label for checkboxes (e.g. with a link to the privacy notice). */
  labelNode?: ReactNode;
};

type Values = Record<string, string | boolean>;

interface FormEngineProps {
  endpoint: string;
  schema: ZodType;
  fields: FieldDef[];
  /** Fixed values merged into the payload (e.g. formType). */
  fixed?: Record<string, string>;
  initialValues?: Values;
  submitLabel: string;
  successTitle: string;
  successBody: (reference: string, duplicate: boolean) => ReactNode;
  ariaLabel: string;
}

function initial(fields: FieldDef[], given: Values = {}): Values {
  const v: Values = {};
  for (const f of fields) v[f.name] = given[f.name] ?? (f.type === "checkbox" ? false : "");
  return v;
}

/**
 * Accessible, progressively-validated form:
 * - client validation with the same Zod schema the API uses;
 * - inline errors + an error summary that receives focus;
 * - values preserved after recoverable errors;
 * - double-submit protection (disabled button + idempotency key);
 * - honeypot field and fill-time signal for spam control;
 * - confirmation that does not promise a response time.
 */
export default function FormEngine(props: FormEngineProps) {
  const { endpoint, schema, fields, fixed, initialValues, submitLabel, successTitle, successBody, ariaLabel } = props;
  const formId = useId().replace(/:/g, "");
  const [values, setValues] = useState<Values>(() => initial(fields, initialValues));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ reference: string; duplicate: boolean } | null>(null);
  // Idempotency key + render start time, created after mount (never during render).
  const meta = useRef<{ submissionKey: string; startedAt: number } | null>(null);
  const honeypot = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    meta.current ??= { submissionKey: crypto.randomUUID(), startedAt: Date.now() };
  }, []);

  const set = (name: string, value: string | boolean) => {
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: "" }));
  };

  const fieldId = (name: string) => `${formId}-${name}`;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    meta.current ??= { submissionKey: crypto.randomUUID(), startedAt: Date.now() };
    const payload = {
      ...values,
      ...fixed,
      submissionKey: meta.current.submissionKey,
      startedAt: meta.current.startedAt,
      website: honeypot.current?.value ?? "",
      sourcePath: window.location.pathname,
    };
    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "_form");
        if (!errs[key]) errs[key] = issue.message;
      }
      setErrors(errs);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
        credentials: "same-origin",
      });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.ok) {
        setDone({ reference: body.data.reference, duplicate: Boolean(body.data.duplicate) });
        requestAnimationFrame(() => doneRef.current?.focus());
        return;
      }
      if (res.status === 400 && body?.error?.details) {
        setErrors(body.error.details);
        requestAnimationFrame(() => summaryRef.current?.focus());
      } else if (res.status === 429) {
        setFormError("You have sent several requests in a short time. Please wait a few minutes and try again.");
      } else {
        setFormError(body?.error?.message ?? "We could not send your message. Please try again later.");
      }
    } catch {
      setFormError("We could not reach the server. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setValues(initial(fields, initialValues));
    setDone(null);
    meta.current = { submissionKey: crypto.randomUUID(), startedAt: Date.now() };
  }

  if (done) {
    return (
      <div role="status" className="animate-enter rounded-2xl border border-emerald-200 bg-emerald-50 p-8">
        <span className="relative inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white" aria-hidden="true">
          <span className="absolute inset-0 animate-pulse-ring rounded-full ring-2 ring-emerald-500" />
          <CircleCheck className="h-6 w-6" />
        </span>
        <h3 ref={doneRef} tabIndex={-1} className="mt-4 text-xl font-bold text-navy-900 focus:outline-none">
          {successTitle}
        </h3>
        <div className="mt-3 text-slate-700">{successBody(done.reference, done.duplicate)}</div>
        <button type="button" onClick={reset} className="mt-6 text-sm font-semibold text-navy-700 underline decoration-gold-500 underline-offset-4 hover:text-navy-900">
          Send another message
        </button>
      </div>
    );
  }

  const errorList = Object.entries(errors).filter(([, m]) => m);

  return (
    <form onSubmit={onSubmit} noValidate aria-label={ariaLabel} className="space-y-6">
      {errorList.length > 0 && (
        <div ref={summaryRef} tabIndex={-1} role="alert" aria-labelledby={`${formId}-err-title`} className="rounded-lg border border-red-300 bg-red-50 p-4 focus:outline-none">
          <h3 id={`${formId}-err-title`} className="text-sm font-bold text-red-900">
            Please correct {errorList.length === 1 ? "this field" : `these ${errorList.length} fields`}:
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-900">
            {errorList.map(([name, msg]) => (
              <li key={name}>
                <a href={`#${fieldId(name)}`} className="underline">
                  {msg}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {formError && (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          {formError}
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        {fields.map((f) => (
          <Field key={f.name} def={f} id={fieldId(f.name)} value={values[f.name]} error={errors[f.name]} onChange={(v) => set(f.name, v)} />
        ))}
      </div>

      {/* Honeypot: hidden from people and assistive technology; bots tend to fill it. */}
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label htmlFor={`${formId}-website`}>Leave this field empty</label>
        <input ref={honeypot} id={`${formId}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={submitting}
          className="btn-shine inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-navy-900 px-7 text-base font-semibold text-white shadow-md shadow-navy-900/15 transition-all duration-300 hover:-translate-y-0.5 hover:bg-navy-800 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
        >
          {submitting ? "Sending…" : submitLabel}
        </button>
        <p className="text-xs text-slate-500">Fields marked * are required.</p>
      </div>
    </form>
  );
}

function Field({ def, id, value, error, onChange }: { def: FieldDef; id: string; value: string | boolean; error?: string; onChange: (v: string | boolean) => void }) {
  const hintId = def.hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(" ") || undefined;
  const span = def.span === "half" ? "" : "sm:col-span-2";
  const inputCls = cn(
    "mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-base text-ink shadow-sm transition-[border-color,box-shadow] duration-200 placeholder:text-slate-400 focus:outline-none focus:ring-4",
    error ? "border-red-500 focus:border-red-600 focus:ring-red-100" : "border-slate-300 hover:border-navy-300 focus:border-navy-600 focus:ring-azure-100"
  );
  const label = (
    <>
      {def.label}
      {def.required && <span aria-hidden="true"> *</span>}
    </>
  );

  if (def.type === "checkbox") {
    return (
      <div className="sm:col-span-2">
        <div className="flex items-start gap-3">
          <input
            id={id}
            name={def.name}
            type="checkbox"
            checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            aria-required={def.required || undefined}
            className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-400 accent-navy-900"
          />
          <label htmlFor={id} className="text-sm leading-relaxed text-slate-700">
            {def.labelNode ?? def.label}
            {def.required && <span aria-hidden="true"> *</span>}
          </label>
        </div>
        {def.hint && (
          <p id={hintId} className="mt-1 pl-8 text-xs text-slate-500">
            {def.hint}
          </p>
        )}
        {error && (
          <p id={errId} className="mt-1 pl-8 text-sm font-medium text-red-700">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={span}>
      <label htmlFor={id} className="block text-sm font-semibold text-navy-900">
        {label}
      </label>
      {def.hint && (
        <p id={hintId} className="mt-0.5 text-xs text-slate-500">
          {def.hint}
        </p>
      )}
      {def.type === "textarea" ? (
        <textarea
          id={id}
          name={def.name}
          rows={def.rows ?? 5}
          maxLength={def.maxLength}
          value={String(value)}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          aria-required={def.required || undefined}
          className={inputCls}
        />
      ) : def.type === "select" ? (
        <select
          id={id}
          name={def.name}
          value={String(value)}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          aria-required={def.required || undefined}
          className={cn(inputCls, "h-12")}
        >
          <option value="">{def.placeholderOption ?? "Select…"}</option>
          {def.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          name={def.name}
          type={def.type}
          value={String(value)}
          maxLength={def.maxLength}
          autoComplete={def.autoComplete}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          aria-required={def.required || undefined}
          className={cn(inputCls, "h-12")}
        />
      )}
      {error && (
        <p id={errId} className="mt-1.5 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function PrivacyAckLabel() {
  return (
    <>
      I have read the{" "}
      <Link href="/privacy" target="_blank" className="font-semibold text-navy-800 underline decoration-gold-500 underline-offset-2">
        privacy notice
      </Link>{" "}
      and agree to RULINGMIND Skills using these details to respond to this enquiry.
    </>
  );
}
