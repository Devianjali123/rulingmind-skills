"use client";

import { useState } from "react";
import ActionButton from "@/components/admin/ActionButton";
import { AdminButton, Card, Checkbox, FormMessage, TextArea, TextInput } from "@/components/admin/fields";
import { useAdminApi } from "@/hooks/useAdminApi";

type Cat = { id: number; name: string; slug: string; description: string | null; sort_order: number; is_active: number; course_count: number };
type Form = { name: string; slug: string; description: string; sortOrder: string; isActive: boolean };
const blank: Form = { name: "", slug: "", description: "", sortOrder: "0", isActive: true };
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default function CategoryManager({ categories, canManage }: { categories: Cat[]; canManage: boolean }) {
  const { call, pending } = useAdminApi();
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [form, setForm] = useState<Form>(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const start = (c?: Cat) => {
    setErrors({});
    setMsg(null);
    setEditing(c ? c.id : "new");
    setForm(c ? { name: c.name, slug: c.slug, description: c.description ?? "", sortOrder: String(c.sort_order), isActive: c.is_active === 1 } : blank);
  };

  async function submit() {
    const body = { ...form, sortOrder: Number(form.sortOrder) || 0 };
    const res = editing === "new" ? await call("POST", "/api/admin/categories", body) : await call("PUT", `/api/admin/categories/${editing}`, body);
    if (!res.ok) {
      setErrors(res.fieldErrors);
      setMsg({ kind: "error", text: res.message });
      return;
    }
    setEditing(null);
    setMsg({ kind: "success", text: "Category saved." });
  }

  return (
    <div className="space-y-6">
      {msg && <FormMessage kind={msg.kind}>{msg.text}</FormMessage>}
      {canManage && editing === null && <AdminButton onClick={() => start()}>+ New category</AdminButton>}
      {editing !== null && (
        <Card title={editing === "new" ? "New category" : "Edit category"}>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="grid gap-4 md:grid-cols-2"
          >
            <TextInput label="Name" required value={form.name} error={errors.name} maxLength={120} onChange={(v) => setForm((f) => ({ ...f, name: v, slug: editing === "new" && (!f.slug || f.slug === slugify(f.name)) ? slugify(v) : f.slug }))} />
            <TextInput label="Slug" required value={form.slug} error={errors.slug} maxLength={160} onChange={(v) => setForm((f) => ({ ...f, slug: v }))} />
            <TextArea label="Description" rows={2} value={form.description} error={errors.description} maxLength={500} className="md:col-span-2" onChange={(v) => setForm((f) => ({ ...f, description: v }))} />
            <TextInput label="Sort order" type="number" value={form.sortOrder} error={errors.sortOrder} onChange={(v) => setForm((f) => ({ ...f, sortOrder: v }))} />
            <div className="self-end">
              <Checkbox label="Active (shown in catalogue filters)" checked={form.isActive} onChange={(v) => setForm((f) => ({ ...f, isActive: v }))} />
            </div>
            <div className="flex gap-2 md:col-span-2">
              <AdminButton type="submit" disabled={pending}>
                Save
              </AdminButton>
              <AdminButton variant="secondary" onClick={() => setEditing(null)}>
                Cancel
              </AdminButton>
            </div>
          </form>
        </Card>
      )}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="px-4 py-2.5">Name</th>
              <th scope="col" className="px-4 py-2.5">Programmes</th>
              <th scope="col" className="px-4 py-2.5">Status</th>
              <th scope="col" className="px-4 py-2.5"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {categories.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-slate-500">No categories yet.</td>
              </tr>
            )}
            {categories.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-2.5">
                  <span className="font-semibold text-navy-900">{c.name}</span>
                  <span className="block text-xs text-slate-500">{c.slug}</span>
                </td>
                <td className="px-4 py-2.5">{c.course_count}</td>
                <td className="px-4 py-2.5">{c.is_active ? "Active" : "Hidden"}</td>
                <td className="px-4 py-2.5 text-right">
                  {canManage && (
                    <span className="inline-flex flex-wrap justify-end gap-2">
                      <AdminButton variant="secondary" onClick={() => start(c)}>
                        Edit
                      </AdminButton>
                      {c.course_count === 0 && <ActionButton label="Delete" method="DELETE" url={`/api/admin/categories/${c.id}`} confirm={`Delete “${c.name}”?`} variant="danger" />}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
