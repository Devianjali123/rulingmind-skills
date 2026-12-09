"use client";

import { useState } from "react";
import ActionButton from "@/components/admin/ActionButton";
import { AdminButton, Card, FormMessage, TextInput } from "@/components/admin/fields";
import { useAdminApi } from "@/hooks/useAdminApi";

type Perm = { slug: string; name: string; description: string | null; group_name: string };
type Role = { id: number; slug: string; name: string; description: string | null; is_system: number; user_count: number; permissions: string[] };

function RoleCard({ role, perms }: { role: Role; perms: Perm[] }) {
  const { call, pending } = useAdminApi();
  const [granted, setGranted] = useState<Set<string>>(new Set(role.permissions));
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const locked = role.slug === "super_admin";
  const groups = [...new Set(perms.map((p) => p.group_name))];
  return (
    <Card
      title={`${role.name}${role.is_system ? "" : " (custom)"}`}
      actions={<span className="text-xs text-slate-500">{role.user_count} user{Number(role.user_count) === 1 ? "" : "s"}</span>}
    >
      {role.description && <p className="mb-4 text-sm text-slate-600">{role.description}</p>}
      {locked && <p className="mb-4 text-sm text-slate-600">The Super Admin role always has every permission and cannot be changed.</p>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => (
          <fieldset key={g}>
            <legend className="text-xs font-semibold uppercase tracking-wide text-slate-500">{g}</legend>
            <div className="mt-1 space-y-1">
              {perms
                .filter((p) => p.group_name === g)
                .map((p) => (
                  <label key={p.slug} className="flex items-start gap-2 text-sm" title={p.description ?? undefined}>
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 accent-navy-900"
                      disabled={locked}
                      checked={locked || granted.has(p.slug)}
                      onChange={(e) => {
                        const next = new Set(granted);
                        if (e.target.checked) next.add(p.slug);
                        else next.delete(p.slug);
                        setGranted(next);
                      }}
                    />
                    <span>
                      {p.name}
                      <span className="block font-mono text-[0.65rem] text-slate-400">{p.slug}</span>
                    </span>
                  </label>
                ))}
            </div>
          </fieldset>
        ))}
      </div>
      {!locked && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <AdminButton
            disabled={pending}
            onClick={async () => {
              const res = await call("PUT", `/api/admin/roles/${role.id}`, { permissions: [...granted] });
              setMsg(res.ok ? { kind: "success", text: "Permissions saved. They apply on each user's next request." } : { kind: "error", text: res.message });
            }}
          >
            Save permissions
          </AdminButton>
          {!role.is_system && Number(role.user_count) === 0 && <ActionButton label="Delete role" method="DELETE" url={`/api/admin/roles/${role.id}`} confirm="Delete this role?" variant="danger" />}
        </div>
      )}
      {msg && (
        <div className="mt-3">
          <FormMessage kind={msg.kind}>{msg.text}</FormMessage>
        </div>
      )}
    </Card>
  );
}

export default function RoleMatrix({ roles, perms }: { roles: Role[]; perms: Perm[] }) {
  const { call, pending } = useAdminApi();
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="space-y-6">
      {roles.map((r) => (
        <RoleCard key={`${r.id}-${r.permissions.join(",")}`} role={r} perms={perms} />
      ))}
      <Card title="Create a custom role">
        <form
          noValidate
          className="grid gap-4 md:grid-cols-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setMsg(null);
            const res = await call("POST", "/api/admin/roles", { slug, name, description });
            if (!res.ok) {
              setErrors(res.fieldErrors);
              return setMsg(res.message);
            }
            setSlug("");
            setName("");
            setDescription("");
            setErrors({});
          }}
        >
          <TextInput label="Name" required value={name} onChange={setName} error={errors.name} maxLength={100} />
          <TextInput label="Identifier" required value={slug} onChange={setSlug} error={errors.slug} maxLength={50} hint="e.g. marketing_viewer" />
          <TextInput label="Description" value={description} onChange={setDescription} error={errors.description} maxLength={255} />
          <div className="md:col-span-3">
            <AdminButton type="submit" disabled={pending}>
              Create role
            </AdminButton>
            {msg && <p className="mt-2 text-sm text-red-700" role="alert">{msg}</p>}
          </div>
        </form>
      </Card>
    </div>
  );
}
