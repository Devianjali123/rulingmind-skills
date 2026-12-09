"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import ActionButton from "@/components/admin/ActionButton";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from "@/lib/security/upload";
import { AdminButton, Card, FormMessage, TextInput } from "@/components/admin/fields";
import { useAdminApi } from "@/hooks/useAdminApi";

type Media = { id: number; file_name: string; original_name: string; mime_type: string; size_bytes: number; width: number | null; height: number | null; alt_text: string; usage_rights: string | null; uploaded_by_name: string | null; created: string };

function MetaEditor({ m }: { m: Media }) {
  const { call, pending } = useAdminApi();
  const [alt, setAlt] = useState(m.alt_text);
  const [rights, setRights] = useState(m.usage_rights ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <form
      noValidate
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const res = await call("PATCH", `/api/admin/media/${m.id}`, { altText: alt, usageRights: rights });
        setMsg(res.ok ? "Saved" : res.message);
      }}
    >
      <TextInput label="Alt text" value={alt} onChange={setAlt} maxLength={300} required />
      <TextInput label="Usage rights / source" value={rights} onChange={setRights} maxLength={300} />
      <div className="flex flex-wrap items-center gap-2">
        <AdminButton type="submit" variant="secondary" disabled={pending}>
          Save details
        </AdminButton>
        <ActionButton label="Delete" method="DELETE" url={`/api/admin/media/${m.id}`} confirm="Delete this image?" variant="danger" />
        {msg && <span className="text-xs text-slate-600" role="status">{msg}</span>}
      </div>
    </form>
  );
}

export default function MediaLibrary({ items }: { items: Media[] }) {
  const { call, pending } = useAdminApi();
  const fileRef = useRef<HTMLInputElement>(null);
  const [alt, setAlt] = useState("");
  const [rights, setRights] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  async function upload() {
    setMsg(null);
    const file = fileRef.current?.files?.[0];
    const errs: Record<string, string> = {};
    if (!file) errs.file = "Choose an image";
    else if (file.size > MAX_UPLOAD_BYTES) errs.file = `Images must be ${MAX_UPLOAD_LABEL} or smaller`;
    if (!alt.trim()) errs.altText = "Describe the image for screen-reader users";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const fd = new FormData();
    fd.set("file", file!);
    fd.set("altText", alt);
    fd.set("usageRights", rights);
    const res = await call("POST", "/api/admin/media", fd);
    if (!res.ok) {
      setErrors(res.fieldErrors);
      return setMsg({ kind: "error", text: res.message });
    }
    setAlt("");
    setRights("");
    if (fileRef.current) fileRef.current.value = "";
    setMsg({ kind: "success", text: "Image uploaded." });
  }

  return (
    <div className="space-y-6">
      <Card title="Upload an image">
        <form
          noValidate
          className="grid gap-4 md:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            upload();
          }}
        >
          <div>
            <label htmlFor="media-file" className="text-sm font-medium text-slate-800">
              Image file <span className="text-red-700" aria-hidden="true">*</span>
            </label>
            <input id="media-file" ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="mt-1 block w-full text-sm" aria-describedby="media-file-hint media-file-error" aria-invalid={errors.file ? true : undefined} />
            <p id="media-file-hint" className="mt-0.5 text-xs text-slate-500">JPEG, PNG, WebP or GIF, up to {MAX_UPLOAD_LABEL}. SVG is not accepted.</p>
            {errors.file && <p id="media-file-error" className="mt-1 text-xs font-medium text-red-700">{errors.file}</p>}
          </div>
          <TextInput label="Alt text" required value={alt} onChange={setAlt} error={errors.altText} maxLength={300} />
          <TextInput label="Usage rights / source" value={rights} onChange={setRights} maxLength={300} hint="Record the licence or owner. Only upload images you have the right to use." />
          <div className="md:col-span-3">
            <AdminButton type="submit" disabled={pending}>
              {pending ? "Uploading…" : "Upload"}
            </AdminButton>
          </div>
        </form>
        {msg && (
          <div className="mt-4">
            <FormMessage kind={msg.kind}>{msg.text}</FormMessage>
          </div>
        )}
      </Card>
      {items.length === 0 ? (
        <p className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500">No images yet.</p>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((m) => (
            <li key={m.id} className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
              <div className="relative aspect-video bg-slate-100">
                <Image src={`/media/${m.file_name}`} alt={m.alt_text} fill sizes="(min-width: 1280px) 30vw, (min-width: 640px) 45vw, 100vw" className="object-contain" unoptimized={m.mime_type === "image/gif"} />
              </div>
              <div className="space-y-3 p-4">
                <p className="text-xs text-slate-500">
                  {m.original_name} · {m.width && m.height ? `${m.width}×${m.height} · ` : ""}
                  {(m.size_bytes / 1024).toFixed(0)} KB · {m.uploaded_by_name ?? "—"} · {m.created}
                </p>
                <MetaEditor m={m} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
