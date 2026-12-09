"use client";

import { Card, Select, TextArea, TextInput } from "@/components/admin/fields";
import EditorFrame, { type EditorMeta } from "@/components/admin/editors/EditorFrame";
import { str, useEntityEditor } from "@/components/admin/editors/useEntityEditor";
import { articleSchema } from "@/lib/validation/admin";
import { options, type Option } from "@/lib/validation/options";

type V = Record<string, string>;


export default function ArticleEditor({ meta, initial, media, courses, owners }: { meta: EditorMeta; initial: Record<string, unknown>; media: Option[]; courses: Option[]; owners: Option[] }) {
  const init = Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, str(v)])) as V;
  if (!options.insightCategories.some((o) => o.value === init.category)) init.category = options.insightCategories[0].value;
  const { values, set, errors, message, save, pending, dirty } = useEntityEditor<V>({ type: "article", id: meta.id, initial: init, schema: articleSchema, toPayload: (v) => v, basePath: "/admin/articles" });
  const f = (k: string) => ({ value: values[k] ?? "", onChange: (x: string) => set(k, x), error: errors[k] });

  return (
    <EditorFrame type="article" meta={meta} onSave={save} saving={pending} dirty={dirty} message={message}>
      <Card title="Article">
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput label="Title" required maxLength={200} {...f("title")} />
          <TextInput label="URL slug" required maxLength={160} {...f("slug")} />
          <Select label="Category" options={options.insightCategories} {...f("category")} />
          <TextInput label="Author name" required maxLength={120} {...f("authorName")} hint="A real, consenting author or team name." />
          <TextArea label="Excerpt" required rows={2} maxLength={500} className="md:col-span-2" {...f("excerpt")} />
          <TextArea label="Body" required rows={18} className="md:col-span-2" {...f("body")} hint="Use ## and ### for headings, - for bullet lists and 1. for numbered lists. HTML is not rendered." />
        </div>
      </Card>
      <Card title="Related content, image & SEO">
        <div className="grid gap-4 md:grid-cols-2">
          <Select label="Cover image" options={media} emptyLabel="— None —" {...f("coverMediaId")} />
          <Select label="Related programme" options={courses} emptyLabel="— None —" {...f("relatedCourseId")} />
          <TextInput label="SEO title" maxLength={70} hint={`${(values.seoTitle ?? "").length}/70`} {...f("seoTitle")} />
          <TextArea label="SEO description" rows={2} maxLength={170} hint={`${(values.seoDescription ?? "").length}/170`} {...f("seoDescription")} />
          <Select label="Content owner" options={owners} emptyLabel="— Unassigned —" {...f("ownerId")} />
          <TextInput label="Next review due" type="date" {...f("nextReviewDate")} />
        </div>
      </Card>
    </EditorFrame>
  );
}
