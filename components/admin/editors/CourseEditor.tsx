"use client";

import { AdminButton, Card, Checkbox, Select, TextArea, TextInput } from "@/components/admin/fields";
import EditorFrame, { type EditorMeta } from "@/components/admin/editors/EditorFrame";
import { str, useEntityEditor } from "@/components/admin/editors/useEntityEditor";
import { SENSITIVE_COURSE_FIELDS } from "@/lib/content/workflow";
import { courseSchema } from "@/lib/validation/admin";
import { options, type Option } from "@/lib/validation/options";

type Module = { title: string; description: string; durationText: string };
type V = Record<string, unknown> & { modules: Module[]; outcomesText: string };

const S = new Set<string>(SENSITIVE_COURSE_FIELDS);


function toValues(data: Record<string, unknown>): V {
  const v: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(data)) v[k] = typeof val === "boolean" || Array.isArray(val) ? val : str(val);
  const modules = ((data.modules as Record<string, unknown>[]) ?? []).map((m) => ({ title: str(m.title), description: str(m.description), durationText: str(m.durationText) }));
  return { ...v, modules, outcomesText: ((data.learningOutcomes as string[]) ?? []).join("\n") } as V;
}

function toPayload(v: V) {
  const { outcomesText, sortOrder, ...rest } = v;
  return {
    ...rest,
    // Sent only when the database stores a display order (see CourseEditor `orderReady`).
    ...(sortOrder !== undefined ? { sortOrder: str(sortOrder) || "0" } : {}),
    learningOutcomes: outcomesText.split("\n").map((s) => s.trim()).filter(Boolean),
    isFeatured: Boolean(v.isFeatured),
  };
}

export default function CourseEditor({
  meta,
  initial,
  categories,
  media,
  owners,
  orderReady = false,
}: {
  meta: EditorMeta;
  initial: Record<string, unknown>;
  categories: Option[];
  media: Option[];
  owners: Option[];
  /** True once the database has a course display order (migration 007). */
  orderReady?: boolean;
}) {
  // The display order field exists only when the database stores it.
  const { sortOrder, ...withoutOrder } = initial;
  const start = orderReady ? { ...withoutOrder, sortOrder: sortOrder ?? 0 } : withoutOrder;
  const { values, set, errors, message, save, pending, dirty } = useEntityEditor<V>({
    type: "course", id: meta.id, initial: toValues(start), schema: courseSchema, toPayload, basePath: "/admin/courses",
  });
  const t = (key: string, label: string, extra: Partial<React.ComponentProps<typeof TextInput>> = {}) => (
    <TextInput label={label} value={str(values[key])} onChange={(x) => set(key, x)} error={errors[key]} sensitive={S.has(key)} {...extra} />
  );
  const ta = (key: string, label: string, extra: Partial<React.ComponentProps<typeof TextArea>> = {}) => (
    <TextArea label={label} value={str(values[key])} onChange={(x) => set(key, x)} error={errors[key]} sensitive={S.has(key)} {...extra} />
  );
  const sel = (key: string, label: string, opts: Option[], extra: Partial<React.ComponentProps<typeof Select>> = {}) => (
    <Select label={label} value={str(values[key])} onChange={(x) => set(key, x)} options={opts} error={errors[key]} sensitive={S.has(key)} {...extra} />
  );
  const setModule = (i: number, patch: Partial<Module>) => set("modules", values.modules.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  const moveModule = (i: number, d: -1 | 1) => {
    const next = [...values.modules];
    const [m] = next.splice(i, 1);
    next.splice(i + d, 0, m);
    set("modules", next);
  };

  return (
    <EditorFrame type="course" meta={meta} onSave={save} saving={pending} dirty={dirty} message={message}>
      <Card title="Basics">
        <div className="grid gap-4 md:grid-cols-2">
          {t("title", "Programme title", { required: true, maxLength: 200 })}
          {t("slug", "URL slug", { required: true, maxLength: 160, hint: "Lowercase words separated by hyphens, e.g. data-analytics-foundations" })}
          {sel("programmeType", "Programme type", options.programmeTypes)}
          {sel("categoryId", "Category", categories, { emptyLabel: "— None —" })}
          {sel("level", "Level", options.levels)}
          {t("audience", "Who it is for", { maxLength: 500 })}
          {ta("summary", "Short learning outcome / summary", { required: true, rows: 2, maxLength: 500, className: "md:col-span-2", hint: "Shown on course cards. One or two sentences." })}
          {ta("description", "Full description", { rows: 8, className: "md:col-span-2", hint: "Use ## for headings, - for bullet lists and 1. for numbered lists." })}
          {t("tags", "Search keywords", { maxLength: 300, className: "md:col-span-2", hint: "Comma-separated; used by catalogue search." })}
        </div>
      </Card>

      <Card title="Delivery & schedule">
        <div className="grid gap-4 md:grid-cols-2">
          {sel("deliveryFormat", "Format", options.formats)}
          {t("durationText", "Duration (as shown)", { maxLength: 120, placeholder: "e.g. 6 weeks, 2 evenings a week" })}
          {t("durationHours", "Total learning hours", { type: "number" })}
          {t("location", "Location", { maxLength: 200, hint: "For in-person or blended delivery." })}
          {t("timezone", "Time zone", { maxLength: 60 })}
          {t("scheduleText", "Schedule details", { maxLength: 500 })}
          {t("startDate", "Start date", { type: "date" })}
          {t("endDate", "End date", { type: "date" })}
          {t("seatLimit", "Seat limit", { type: "number" })}
          {t("tools", "Tools and platforms used", { maxLength: 500 })}
        </div>
      </Card>

      <Card title="Learning">
        <div className="grid gap-4">
          <TextArea
            label="Learning outcomes"
            sensitive
            rows={6}
            value={values.outcomesText}
            onChange={(x) => set("outcomesText", x)}
            error={errors.learningOutcomes ?? Object.entries(errors).find(([k]) => k.startsWith("learningOutcomes."))?.[1]}
            hint="One outcome per line, at most 8. Describe what learners will be able to do."
          />
          {ta("prerequisites", "Prerequisites", { rows: 3 })}
          {ta("eligibility", "Eligibility", { rows: 3 })}
          {ta("assessmentInfo", "Assessment", { rows: 3 })}
          {ta("completionCriteria", "Completion criteria", { rows: 3 })}
        </div>
      </Card>

      <Card
        title="Syllabus modules"
        actions={
          <AdminButton variant="secondary" onClick={() => set("modules", [...values.modules, { title: "", description: "", durationText: "" }])} disabled={values.modules.length >= 60}>
            + Add module
          </AdminButton>
        }
      >
        {values.modules.length === 0 && <p className="text-sm text-slate-500">No modules yet.</p>}
        <ol className="space-y-4">
          {values.modules.map((m, i) => (
            <li key={i} className="rounded-md border border-slate-200 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-700">Module {i + 1}</span>
                <span className="flex gap-1">
                  <AdminButton variant="secondary" className="h-7 px-2" disabled={i === 0} onClick={() => moveModule(i, -1)} aria-label={`Move module ${i + 1} up`}>
                    ↑
                  </AdminButton>
                  <AdminButton variant="secondary" className="h-7 px-2" disabled={i === values.modules.length - 1} onClick={() => moveModule(i, 1)} aria-label={`Move module ${i + 1} down`}>
                    ↓
                  </AdminButton>
                  <AdminButton variant="secondary" className="h-7 px-2 text-red-700" onClick={() => set("modules", values.modules.filter((_, j) => j !== i))} aria-label={`Remove module ${i + 1}`}>
                    Remove
                  </AdminButton>
                </span>
              </div>
              <div className="grid gap-3 md:grid-cols-[1fr_12rem]">
                <TextInput label="Title" value={m.title} onChange={(x) => setModule(i, { title: x })} error={errors[`modules.${i}.title`]} required maxLength={200} />
                <TextInput label="Duration" value={m.durationText} onChange={(x) => setModule(i, { durationText: x })} maxLength={80} />
                <TextArea label="Topics covered" value={m.description} onChange={(x) => setModule(i, { description: x })} rows={3} className="md:col-span-2" />
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <Card title="Certificates, affiliations & people">
        <div className="grid gap-4">
          {ta("certificateWording", "Certificate wording", { rows: 2, hint: "Only describe certificates that have been approved. Do not imply accreditation that does not exist." })}
          {ta("affiliationText", "Affiliations / partners", { rows: 2, hint: "Only confirmed, written partnerships." })}
          {ta("trainerDetails", "Trainer details", { rows: 3, hint: "Only trainers confirmed for this programme." })}
          {ta("supportDetails", "Learner support", { rows: 2 })}
        </div>
      </Card>

      <Card title="Fees & availability">
        <div className="grid gap-4 md:grid-cols-2">
          {sel("feeMode", "Fee display", options.feeModes)}
          {values.feeMode === "fixed" && (
            <>
              {t("feeAmount", "Approved fee", { type: "number" })}
              {t("feeCurrency", "Currency", { maxLength: 3 })}
              {t("feeTaxNote", "Tax note", { maxLength: 300, placeholder: "e.g. Inclusive of GST" })}
            </>
          )}
          {t("feeIncludes", "Fee includes", { maxLength: 500, className: "md:col-span-2" })}
          {ta("cancellationTerms", "Cancellation & refund terms", { rows: 3, className: "md:col-span-2" })}
          {sel("availability", "Availability", options.availability)}
          {sel("ctaType", "Call to action", options.ctaTypes)}
          <div className="md:col-span-2">
            <Checkbox label="Feature on the homepage" checked={Boolean(values.isFeatured)} onChange={(x) => set("isFeatured", x)} hint="Only open or interest-only programmes are shown as featured." />
          </div>
          {orderReady
            ? t("sortOrder", "Display order", { type: "number", hint: "Where this programme appears in course lists: lower numbers first. Leave 0 to use the default order (featured first, then start date)." })
            : <p className="text-xs text-slate-500 md:col-span-2">Display order becomes available after database update 007. Until then, lists show featured programmes first, then by start date.</p>}
        </div>
      </Card>

      <Card title="Image & search engines">
        <div className="grid gap-4 md:grid-cols-2">
          {sel("imageMediaId", "Card image", media, { emptyLabel: "— None —", hint: "Upload images in Media first." })}
          {t("canonicalUrl", "Canonical URL (optional)", { maxLength: 500 })}
          {t("seoTitle", "SEO title", { maxLength: 70, hint: `${str(values.seoTitle).length}/70` })}
          {ta("seoDescription", "SEO description", { rows: 2, maxLength: 170, hint: `${str(values.seoDescription).length}/170` })}
        </div>
      </Card>

      <Card title="Governance">
        <div className="grid gap-4 md:grid-cols-3">
          {sel("ownerId", "Content owner", owners, { emptyLabel: "— Unassigned —" })}
          {t("lastReviewedAt", "Last reviewed", { type: "date" })}
          {t("nextReviewDate", "Next review due", { type: "date" })}
        </div>
      </Card>
    </EditorFrame>
  );
}
