"use client";

import { useState } from "react";
import { AdminButton, Card, Checkbox, FormMessage, Select, TextArea, TextInput } from "@/components/admin/fields";
import EditorFrame, { type EditorMeta } from "@/components/admin/editors/EditorFrame";
import { str, useEntityEditor } from "@/components/admin/editors/useEntityEditor";
import { SYSTEM_PAGES } from "@/lib/content/page-defaults";
import {
  COURSE_SOURCES,
  FEATURE_LAYOUTS,
  ITEM_FIELDS,
  LINK_TOKENS,
  SECTION_BACKGROUNDS,
  SECTION_FORMS,
  SECTION_ICONS,
  SECTION_TYPES,
  normaliseSection,
  type SectionType,
} from "@/lib/content/sections";
import { pageSchema } from "@/lib/validation/admin";
import type { Option } from "@/lib/validation/options";

type EdItem = { icon: string; title: string; body: string; href: string; cta: string; value: string };
type EdContent = { items: EdItem[]; layout: string; columns: string; imagePosition: string; form: string; source: string; limit: string; secondaryLabel: string; secondaryHref: string; note: string };
type EdSection = {
  uid: string;
  type: SectionType;
  sectionKey: string;
  eyebrow: string;
  heading: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  mediaId: string;
  isVisible: boolean;
  background: string;
  content: EdContent;
};
type V = Record<string, unknown> & { sections: EdSection[] };

const opts = (o: Record<string, string>): Option[] => Object.entries(o).map(([value, label]) => ({ value, label }));
const TYPE_OPTIONS: Option[] = Object.entries(SECTION_TYPES).map(([value, t]) => ({ value, label: t.label }));
const ICON_OPTIONS: Option[] = SECTION_ICONS.map((i) => ({ value: i, label: i.replace(/-/g, " ") }));
const WITH_BUTTON: SectionType[] = ["text", "hero", "features", "services", "steps", "checklist", "cta", "courses", "insights"];
const WITH_SECONDARY: SectionType[] = ["hero", "cta"];
const LINK_HINT = `A site path (/courses), an anchor on this page (#enquiry), a full https:// link, or ${Object.entries(LINK_TOKENS)
  .map(([k, v]) => `${k} for ${v}`)
  .join(", ")}.`;

let uidSeq = 0;
const uid = () => `s${Date.now().toString(36)}${(uidSeq++).toString(36)}`;
const emptyItem = (): EdItem => ({ icon: "", title: "", body: "", href: "", cta: "", value: "" });

function toEdSection(s: Record<string, unknown>): EdSection {
  const c = (s.content as Record<string, unknown>) ?? {};
  return {
    uid: uid(),
    type: ((s.type as string) || "text") as SectionType,
    sectionKey: str(s.sectionKey),
    eyebrow: str(s.eyebrow),
    heading: str(s.heading),
    body: str(s.body),
    ctaLabel: str(s.ctaLabel),
    ctaHref: str(s.ctaHref),
    mediaId: str(s.mediaId),
    isVisible: s.isVisible !== false,
    background: str(s.background) || "auto",
    content: {
      items: ((c.items as Record<string, unknown>[]) ?? []).map((it) => ({ icon: str(it.icon), title: str(it.title), body: str(it.body), href: str(it.href), cta: str(it.cta), value: str(it.value) })),
      layout: str(c.layout), columns: str(c.columns), imagePosition: str(c.imagePosition), form: str(c.form), source: str(c.source),
      limit: str(c.limit), secondaryLabel: str(c.secondaryLabel), secondaryHref: str(c.secondaryHref), note: str(c.note),
    },
  };
}

function toValues(data: Record<string, unknown>): V {
  const v: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(data)) if (k !== "sections") v[k] = str(val);
  return { ...v, sections: ((data.sections as Record<string, unknown>[]) ?? []).map(toEdSection) } as V;
}

const nul = (s: string) => (s ? s : null);
const num = (s: string) => (s ? Number(s) : null);

function toPayload(v: V, isCustom: boolean) {
  const { sections, slug, ...rest } = v;
  return {
    ...rest,
    ...(isCustom ? { slug } : {}),
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- uid is editor-only and must not be sent
    sections: sections.map(({ uid: _uid, content: c, ...s }) => ({
      ...s,
      content: {
        items: c.items.map((it) => ({ ...it })),
        layout: nul(c.layout), columns: num(c.columns), imagePosition: nul(c.imagePosition), form: nul(c.form), source: nul(c.source),
        limit: num(c.limit), secondaryLabel: c.secondaryLabel, secondaryHref: c.secondaryHref, note: c.note,
      },
    })),
  };
}

export default function PageEditor({
  meta,
  initial,
  media,
  owners,
  slug,
  kind,
  navLinked = false,
  extrasReady = false,
}: {
  meta: EditorMeta;
  initial: Record<string, unknown>;
  media: Option[];
  owners: Option[];
  slug: string;
  kind: "system" | "custom";
  navLinked?: boolean;
  /** True once the database stores the hero eyebrow and second button (migration 007). */
  extrasReady?: boolean;
}) {
  const isCustom = kind === "custom";
  const def = isCustom ? undefined : SYSTEM_PAGES[slug];
  const { values, set, errors, message, save, pending, dirty } = useEntityEditor<V>({
    type: "page",
    id: meta.id,
    initial: toValues(initial),
    schema: pageSchema,
    toPayload: (v) => toPayload(v, isCustom),
    basePath: "/admin/pages",
  });
  const [open, setOpen] = useState<Set<string>>(() => new Set(values.sections.length <= 2 ? values.sections.map((s) => s.uid) : []));
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmDefaults, setConfirmDefaults] = useState(false);

  const f = (k: string, placeholder?: string) => ({ value: str(values[k]), onChange: (x: string) => set(k, x), error: errors[k], placeholder });
  const sections = values.sections;
  const setSections = (next: EdSection[]) => set("sections", next);
  const patch = (i: number, p: Partial<EdSection>) => setSections(sections.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const patchContent = (i: number, p: Partial<EdContent>) => patch(i, { content: { ...sections[i].content, ...p } });
  const move = (i: number, d: -1 | 1) => {
    const next = [...sections];
    const [s] = next.splice(i, 1);
    next.splice(i + d, 0, s);
    setSections(next);
  };
  const toggle = (id: string) =>
    setOpen((o) => {
      const n = new Set(o);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const add = (type: SectionType) => {
    const s = toEdSection({ type, content: { items: ITEM_FIELDS[type] ? [emptyItem()] : [] } });
    setSections([...sections, s]);
    setOpen((o) => new Set(o).add(s.uid));
  };
  const loadDefaults = () => {
    const next = (def?.sections ?? []).map((d) => toEdSection(normaliseSection(d) as unknown as Record<string, unknown>));
    setSections(next);
    setOpen(new Set());
    setConfirmDefaults(false);
  };
  const e = (i: number, k: string) => errors[`sections.${i}.${k}`];
  const slugChanged = isCustom && meta.id && str(values.slug) !== slug;
  const [newType, setNewType] = useState<SectionType>("text");

  return (
    <EditorFrame type="page" meta={meta} onSave={save} saving={pending} dirty={dirty} message={message}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
        <p>
          {isCustom ? "Custom page" : "Built-in page"} at <code className="rounded bg-slate-100 px-1">{isCustom ? `/${str(values.slug) || "…"}` : def?.path ?? `/${slug}`}</code>. Changes appear on the website only after the page is published.
        </p>
        {meta.id ? (
          <a href={`/preview/pages/${meta.id}`} target="_blank" rel="noopener" className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 bg-white px-3 font-medium text-navy-900 hover:bg-slate-50">
            Preview saved version <span aria-hidden="true">↗</span>
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        ) : null}
      </div>
      {dirty && meta.id ? <p className="text-xs text-slate-500">Preview shows the last saved version. Save first to preview your latest changes.</p> : null}
      {def?.fixed && <FormMessage kind="info">{def.fixed}</FormMessage>}

      <Card title="Page title and hero">
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput label="Page title" required maxLength={200} hint="Name of the page in the admin and breadcrumbs. Visitors see the hero heading." {...f("title")} />
          {isCustom && (
            <TextInput
              label="Web address"
              required
              maxLength={120}
              hint={`Lowercase letters, numbers and hyphens. The page will be at /${str(values.slug) || "your-address"}.`}
              {...f("slug")}
            />
          )}
          {extrasReady && (
            <TextInput
              label="Small heading above the title (eyebrow)"
              maxLength={120}
              {...f("heroEyebrow", def?.eyebrow || undefined)}
              hint={def ? "Leave empty to keep the built-in text shown as the placeholder." : undefined}
            />
          )}
          <TextInput label="Hero heading" maxLength={200} {...f("heroHeading", def?.hero.heading || undefined)} hint={def ? "Leave empty to keep the built-in heading shown as the placeholder." : undefined} />
          <TextArea label="Hero description" rows={3} maxLength={2000} className="md:col-span-2" {...f("heroBody")} hint={def?.hero.body ? `Built-in text: “${def.hero.body.slice(0, 140)}${def.hero.body.length > 140 ? "…" : ""}”` : undefined} />
          <TextInput label="Hero button text" maxLength={80} {...f("heroCtaLabel", def?.hero.ctaLabel)} />
          <TextInput label="Hero button link" maxLength={500} {...f("heroCtaHref", def?.hero.ctaHref)} hint={LINK_HINT} />
          {extrasReady ? (
            <>
              <TextInput label="Second hero button text" maxLength={80} {...f("heroSecondaryLabel", def?.hero.secondaryLabel)} />
              <TextInput label="Second hero button link" maxLength={500} {...f("heroSecondaryHref", def?.hero.secondaryHref)} hint="Same kinds of link as the first button." />
            </>
          ) : (
            <p className="text-xs text-slate-500 md:col-span-2">The hero eyebrow and second hero button become editable after database update 007. Until then the built-in values are shown.</p>
          )}
          <Select
            label="Hero image"
            options={media}
            emptyLabel="— None (use the built-in artwork) —"
            {...f("heroMediaId")}
            hint="Shown beside the hero text on large screens and below it on phones. Upload images and set alt text in Admin → Media."
          />
        </div>
        {slugChanged && navLinked && (
          <p role="alert" className="mt-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
            The main menu links to <code>/{slug}</code>. After this change that link will be broken. Update it in Admin → Navigation.
          </p>
        )}
      </Card>

      <Card
        title={`Sections (${sections.length})`}
        actions={
          def?.sections.length ? (
            <AdminButton variant="secondary" onClick={() => (sections.length ? setConfirmDefaults(true) : loadDefaults())}>
              Start from the built-in sections
            </AdminButton>
          ) : undefined
        }
      >
        {confirmDefaults && (
          <div role="alertdialog" aria-label="Replace sections" className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            Replace the {sections.length} section(s) below with the page’s built-in sections? Nothing is saved until you save.
            <AdminButton variant="danger" className="h-8" onClick={loadDefaults}>
              Replace sections
            </AdminButton>
            <AdminButton variant="secondary" className="h-8" onClick={() => setConfirmDefaults(false)}>
              Cancel
            </AdminButton>
          </div>
        )}
        {sections.length === 0 && (
          <p className="mb-4 rounded-md bg-slate-50 p-4 text-sm text-slate-600">
            {def?.sections.length
              ? "No sections yet, so the website shows this page’s built-in sections. Use “Start from the built-in sections” to edit them here."
              : "No sections yet. Add one below."}
          </p>
        )}
        <ol className="space-y-3">
          {sections.map((s, i) => {
            const isOpen = open.has(s.uid);
            const t = SECTION_TYPES[s.type];
            const itemsDef = ITEM_FIELDS[s.type];
            const bodyLabel = ["text", "hero", "cta"].includes(s.type) ? "Text" : "Introduction";
            return (
              <li key={s.uid} className={`rounded-lg border ${s.isVisible ? "border-slate-200 bg-white" : "border-dashed border-slate-300 bg-slate-50"}`}>
                <div className="flex flex-wrap items-center gap-2 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => toggle(s.uid)}
                    aria-expanded={isOpen}
                    aria-controls={`${s.uid}-body`}
                    className="flex min-w-0 flex-1 items-center gap-2 rounded px-1 py-1 text-left text-sm hover:bg-slate-50"
                  >
                    <span aria-hidden="true" className={`text-slate-400 transition-transform ${isOpen ? "rotate-90" : ""}`}>
                      ▸
                    </span>
                    <span className="font-semibold text-slate-700">{i + 1}.</span>
                    <span className="rounded bg-navy-50 px-1.5 py-0.5 text-xs font-medium text-navy-800">{t.label}</span>
                    <span className="truncate text-slate-900">{s.heading || <span className="italic text-slate-400">No heading</span>}</span>
                    {!s.isVisible && <span className="text-xs font-medium text-slate-500">(hidden)</span>}
                  </button>
                  <span className="flex gap-1">
                    <AdminButton variant="secondary" className="h-8 px-2" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move section ${i + 1} up`}>
                      ↑
                    </AdminButton>
                    <AdminButton variant="secondary" className="h-8 px-2" disabled={i === sections.length - 1} onClick={() => move(i, 1)} aria-label={`Move section ${i + 1} down`}>
                      ↓
                    </AdminButton>
                    <AdminButton variant="secondary" className="h-8 px-2" onClick={() => patch(i, { isVisible: !s.isVisible })} aria-label={`${s.isVisible ? "Hide" : "Show"} section ${i + 1}`}>
                      {s.isVisible ? "Hide" : "Show"}
                    </AdminButton>
                    <AdminButton variant="secondary" className="h-8 px-2 text-red-700" onClick={() => setConfirmDelete(s.uid)} aria-label={`Delete section ${i + 1}`}>
                      Delete
                    </AdminButton>
                  </span>
                </div>
                {confirmDelete === s.uid && (
                  <div role="alertdialog" aria-label={`Delete section ${i + 1}`} className="mx-3 mb-3 flex flex-wrap items-center gap-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900">
                    Delete section {i + 1} ({t.label})? You can still discard this by leaving without saving.
                    <AdminButton
                      variant="danger"
                      className="h-8"
                      onClick={() => {
                        setSections(sections.filter((x) => x.uid !== s.uid));
                        setConfirmDelete(null);
                      }}
                    >
                      Delete section
                    </AdminButton>
                    <AdminButton variant="secondary" className="h-8" onClick={() => setConfirmDelete(null)}>
                      Cancel
                    </AdminButton>
                  </div>
                )}
                {isOpen && (
                  <div id={`${s.uid}-body`} className="space-y-4 border-t border-slate-100 p-4">
                    <p className="text-xs text-slate-500">{t.hint}</p>
                    <div className="grid gap-3 md:grid-cols-3">
                      <Select label="Section type" value={s.type} onChange={(x) => patch(i, { type: x as SectionType })} options={TYPE_OPTIONS} />
                      <Select label="Background" value={s.background} onChange={(x) => patch(i, { background: x })} options={opts(SECTION_BACKGROUNDS)} />
                      <TextInput label="Anchor (optional)" value={s.sectionKey} onChange={(x) => patch(i, { sectionKey: x })} error={e(i, "sectionKey")} maxLength={60} hint="Lets links jump here, e.g. enquiry → #enquiry" />
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <TextInput label="Small heading above (eyebrow)" value={s.eyebrow} onChange={(x) => patch(i, { eyebrow: x })} error={e(i, "eyebrow")} maxLength={120} />
                      <TextInput label="Heading" value={s.heading} onChange={(x) => patch(i, { heading: x })} error={e(i, "heading")} maxLength={200} />
                      {s.type !== "panels" && (
                        <TextArea
                          label={bodyLabel}
                          value={s.body}
                          onChange={(x) => patch(i, { body: x })}
                          error={e(i, "body")}
                          rows={s.type === "text" ? 6 : 3}
                          className="md:col-span-2"
                          hint="Plain text. Start a line with ## for a subheading, - for a bullet or 1. for a numbered item. Leave a blank line between paragraphs."
                        />
                      )}
                      {WITH_BUTTON.includes(s.type) && (
                        <>
                          <TextInput label="Button text" value={s.ctaLabel} onChange={(x) => patch(i, { ctaLabel: x })} error={e(i, "ctaLabel")} maxLength={80} />
                          <TextInput label="Button link" value={s.ctaHref} onChange={(x) => patch(i, { ctaHref: x })} error={e(i, "ctaHref")} maxLength={500} hint={LINK_HINT} />
                        </>
                      )}
                      {WITH_SECONDARY.includes(s.type) && (
                        <>
                          <TextInput label="Second button text" value={s.content.secondaryLabel} onChange={(x) => patchContent(i, { secondaryLabel: x })} maxLength={80} />
                          <TextInput label="Second button link" value={s.content.secondaryHref} onChange={(x) => patchContent(i, { secondaryHref: x })} error={e(i, "content.secondaryHref")} maxLength={500} />
                        </>
                      )}
                      {s.type === "text" && (
                        <>
                          <Select label="Image" value={s.mediaId} onChange={(x) => patch(i, { mediaId: x })} options={media} emptyLabel="— None —" hint="Upload images and set their alt text in Admin → Media." />
                          <Select label="Image position" value={s.content.imagePosition || "right"} onChange={(x) => patchContent(i, { imagePosition: x })} options={[{ value: "right", label: "Right of the text" }, { value: "left", label: "Left of the text" }]} />
                        </>
                      )}
                      {s.type === "features" && (
                        <>
                          <Select label="Layout" value={s.content.layout || "grid"} onChange={(x) => patchContent(i, { layout: x })} options={opts(FEATURE_LAYOUTS)} />
                          <Select label="Columns on large screens" value={s.content.columns} onChange={(x) => patchContent(i, { columns: x })} options={["2", "3", "4", "5"].map((n) => ({ value: n, label: n }))} emptyLabel="Automatic" />
                        </>
                      )}
                      {(s.type === "stats" || s.type === "steps") && (
                        <Select label="Columns on large screens" value={s.content.columns} onChange={(x) => patchContent(i, { columns: x })} options={["2", "3", "4"].map((n) => ({ value: n, label: n }))} emptyLabel="Automatic" />
                      )}
                      {s.type === "form" && (
                        <>
                          <Select label="Form" value={s.content.form} onChange={(x) => patchContent(i, { form: x })} options={opts(SECTION_FORMS)} emptyLabel="— Choose a form —" error={e(i, "content.form")} />
                          <TextArea label="Note beside the form (optional)" value={s.content.note} onChange={(x) => patchContent(i, { note: x })} rows={2} />
                        </>
                      )}
                      {s.type === "courses" && (
                        <>
                          <Select label="Programmes to show" value={s.content.source || "featured"} onChange={(x) => patchContent(i, { source: x })} options={opts(COURSE_SOURCES)} />
                          <Select label="How many" value={s.content.limit || "6"} onChange={(x) => patchContent(i, { limit: x })} options={["3", "6", "9", "12"].map((n) => ({ value: n, label: n }))} />
                        </>
                      )}
                      {s.type === "insights" && (
                        <Select label="How many" value={s.content.limit || "3"} onChange={(x) => patchContent(i, { limit: x })} options={["3", "6", "9"].map((n) => ({ value: n, label: n }))} />
                      )}
                      {s.type === "contact" && (
                        <p className="text-sm text-slate-600 md:col-span-2">
                          Shows the contact details and map from Admin → Settings → Contact. The map appears only after a verified location is entered and “Show map” is turned on.
                        </p>
                      )}
                    </div>
                    {itemsDef && (
                      <ItemsEditor
                        noun={itemsDef.noun}
                        fields={itemsDef.fields}
                        max={itemsDef.max}
                        items={s.content.items}
                        onChange={(items) => patchContent(i, { items })}
                        error={(j, k) => e(i, `content.items.${j}.${k}`)}
                        listError={e(i, "content.items")}
                        type={s.type}
                      />
                    )}
                    <Checkbox label="Visible on the website" checked={s.isVisible} onChange={(x) => patch(i, { isVisible: x })} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4">
          <div className="w-64">
            <Select label="New section type" value={newType} onChange={(x) => setNewType(x as SectionType)} options={TYPE_OPTIONS} />
          </div>
          <AdminButton variant="secondary" disabled={sections.length >= 30} onClick={() => add(newType)}>
            + Add section
          </AdminButton>
        </div>
      </Card>

      <Card title="SEO & governance">
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput label="SEO title" maxLength={70} hint={`${str(values.seoTitle).length}/70`} {...f("seoTitle")} />
          <TextArea label="SEO description" rows={2} maxLength={170} hint={`${str(values.seoDescription).length}/170`} {...f("seoDescription")} />
          <Select label="Content owner" options={owners} emptyLabel="— Unassigned —" {...f("ownerId")} />
          <TextInput label="Next review due" type="date" {...f("nextReviewDate")} />
        </div>
      </Card>
    </EditorFrame>
  );
}

const FIELD_LABEL: Record<string, Record<string, string>> = {
  faq: { title: "Question", body: "Answer" },
  stats: { value: "Figure (e.g. 120+)", title: "Label" },
  panels: { value: "Small heading", cta: "Button text", href: "Button link" },
};

function ItemsEditor({
  noun,
  fields,
  max,
  items,
  onChange,
  error,
  listError,
  type,
}: {
  noun: string;
  fields: ("icon" | "title" | "body" | "href" | "cta" | "value")[];
  max: number;
  items: EdItem[];
  onChange: (items: EdItem[]) => void;
  error: (j: number, k: string) => string | undefined;
  listError?: string;
  type: SectionType;
}) {
  const label = (k: string, fallback: string) => FIELD_LABEL[type]?.[k] ?? fallback;
  const set = (j: number, p: Partial<EdItem>) => onChange(items.map((it, x) => (x === j ? { ...it, ...p } : it)));
  const move = (j: number, d: -1 | 1) => {
    const next = [...items];
    const [it] = next.splice(j, 1);
    next.splice(j + d, 0, it);
    onChange(next);
  };
  return (
    <fieldset className="rounded-md border border-slate-200 p-3">
      <legend className="px-1 text-sm font-semibold capitalize text-slate-700">{noun}s</legend>
      {type === "stats" && <p className="mb-2 text-xs text-amber-800">Publish only figures that are verified and current.</p>}
      {listError && <p className="mb-2 text-sm text-red-700">{listError}</p>}
      <ol className="space-y-3">
        {items.map((it, j) => (
          <li key={j} className="rounded-md bg-slate-50 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {noun} {j + 1}
              </span>
              <span className="flex gap-1">
                <AdminButton variant="secondary" className="h-7 px-2" disabled={j === 0} onClick={() => move(j, -1)} aria-label={`Move ${noun} ${j + 1} up`}>
                  ↑
                </AdminButton>
                <AdminButton variant="secondary" className="h-7 px-2" disabled={j === items.length - 1} onClick={() => move(j, 1)} aria-label={`Move ${noun} ${j + 1} down`}>
                  ↓
                </AdminButton>
                <AdminButton variant="secondary" className="h-7 px-2 text-red-700" onClick={() => onChange(items.filter((_, x) => x !== j))} aria-label={`Remove ${noun} ${j + 1}`}>
                  Remove
                </AdminButton>
              </span>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {fields.includes("icon") && <Select label="Icon" value={it.icon} onChange={(x) => set(j, { icon: x })} options={ICON_OPTIONS} emptyLabel="Default" />}
              {fields.includes("value") && <TextInput label={label("value", "Value")} value={it.value} onChange={(x) => set(j, { value: x })} error={error(j, "value")} maxLength={40} />}
              {fields.includes("title") && <TextInput label={label("title", "Title")} value={it.title} onChange={(x) => set(j, { title: x })} error={error(j, "title")} maxLength={200} />}
              {fields.includes("body") && <TextArea label={label("body", "Text")} value={it.body} onChange={(x) => set(j, { body: x })} error={error(j, "body")} rows={2} className="md:col-span-2" />}
              {fields.includes("href") && <TextInput label={label("href", "Link (optional)")} value={it.href} onChange={(x) => set(j, { href: x })} error={error(j, "href")} maxLength={500} />}
              {fields.includes("cta") && <TextInput label={label("cta", "Link text")} value={it.cta} onChange={(x) => set(j, { cta: x })} maxLength={80} />}
            </div>
          </li>
        ))}
      </ol>
      <AdminButton variant="secondary" className="mt-3" disabled={items.length >= max} onClick={() => onChange([...items, emptyItem()])}>
        + Add {noun}
      </AdminButton>
    </fieldset>
  );
}
