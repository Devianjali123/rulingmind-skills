"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminButton, Checkbox, FormMessage, TextInput } from "@/components/admin/fields";
import { useAdminApi } from "@/hooks/useAdminApi";

type Role = { id: number; name: string; slug: string; description: string | null };

function RolePicker({ roles, value, onChange, canGrantSuper, error }: { roles: Role[]; value: number[]; onChange: (v: number[]) => void; canGrantSuper: boolean; error?: string }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-slate-800">Roles</legend>
      <div className="mt-2 space-y-2">
        {roles.map((r) => (
          <Checkbox
            key={r.id}
            label={r.name}
            hint={r.description ?? undefined}
            checked={value.includes(r.id)}
            disabled={r.slug === "super_admin" && !canGrantSuper}
            onChange={(c) => onChange(c ? [...value, r.id] : value.filter((x) => x !== r.id))}
          />
        ))}
      </div>
      {error && <p className="mt-1 text-xs font-medium text-red-700">{error}</p>}
    </fieldset>
  );
}

/** Shows a one-time link with copy support. The link is never stored in plain text on the server. */
export function OneTimeLink({ link, purpose }: { link: string; purpose: "invite" | "reset" }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-2 rounded-md border border-gold-300 bg-gold-50 p-4 text-sm">
      <p className="font-semibold text-navy-900">{purpose === "invite" ? "Invitation link (valid 72 hours)" : "Password reset link (valid 24 hours)"}</p>
      <p className="text-slate-700">Send this to the person through a trusted channel. It is shown only once and works only once.</p>
      <input readOnly value={link} className="admin-input font-mono text-xs" onFocus={(e) => e.currentTarget.select()} aria-label="One-time link" />
      <AdminButton
        variant="secondary"
        onClick={async () => {
          await navigator.clipboard.writeText(link).catch(() => {});
          setCopied(true);
        }}
      >
        {copied ? "Copied" : "Copy link"}
      </AdminButton>
    </div>
  );
}

export function InviteUserForm({ roles, canGrantSuper }: { roles: Role[]; canGrantSuper: boolean }) {
  const { call, pending } = useAdminApi();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [roleIds, setRoleIds] = useState<number[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);

  if (link)
    return (
      <div className="space-y-4">
        <FormMessage kind="success">Administrator invited. They will set their own password using the link.</FormMessage>
        <OneTimeLink link={link} purpose="invite" />
        <Link href="/admin/users" className="inline-block text-sm font-semibold text-navy-800 underline">
          Back to administrators
        </Link>
      </div>
    );

  return (
    <form
      noValidate
      className="max-w-xl space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setMsg(null);
        const res = await call<{ id: number; inviteLink: string }>("POST", "/api/admin/users", { email, name, roleIds }, { refresh: false });
        if (!res.ok) {
          setErrors(res.fieldErrors);
          return setMsg(res.message);
        }
        setLink(res.data.inviteLink);
      }}
    >
      {msg && <FormMessage kind="error">{msg}</FormMessage>}
      <TextInput label="Full name" required value={name} onChange={setName} error={errors.name} maxLength={120} />
      <TextInput label="Work email" type="email" required value={email} onChange={setEmail} error={errors.email} maxLength={254} />
      <RolePicker roles={roles} value={roleIds} onChange={setRoleIds} canGrantSuper={canGrantSuper} error={errors.roleIds} />
      <p className="text-xs text-slate-500">Grant the least access needed. No password is set here — the person chooses their own.</p>
      <AdminButton type="submit" disabled={pending}>
        Create invitation
      </AdminButton>
    </form>
  );
}

export function EditUserForm({
  user,
  roles,
  roleIds: initialRoles,
  canGrantSuper,
  isSelf,
}: {
  user: { id: number; name: string; status: string; mfaEnabled: boolean };
  roles: Role[];
  roleIds: number[];
  canGrantSuper: boolean;
  isSelf: boolean;
}) {
  const { call, pending } = useAdminApi();
  const [name, setName] = useState(user.name);
  const [roleIds, setRoleIds] = useState(initialRoles);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [link, setLink] = useState<{ url: string; purpose: "invite" | "reset" } | null>(null);

  const patch = async (body: Record<string, unknown>, success: string) => {
    setMsg(null);
    const res = await call("PATCH", `/api/admin/users/${user.id}`, body);
    if (!res.ok) {
      setErrors(res.fieldErrors);
      return setMsg({ kind: "error", text: res.message });
    }
    setErrors({});
    setMsg({ kind: "success", text: success });
  };
  const issue = async (purpose: "invite" | "reset") => {
    setMsg(null);
    const res = await call<{ link: string }>("POST", `/api/admin/users/${user.id}/link`, { purpose }, { refresh: false });
    if (!res.ok) return setMsg({ kind: "error", text: res.message });
    setLink({ url: res.data.link, purpose });
  };

  return (
    <div className="space-y-8">
      {msg && <FormMessage kind={msg.kind}>{msg.text}</FormMessage>}
      <form
        noValidate
        className="max-w-xl space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          patch({ name, roleIds }, "Saved. Permission changes apply on the user's next request.");
        }}
      >
        <TextInput label="Full name" required value={name} onChange={setName} error={errors.name} maxLength={120} />
        <RolePicker roles={roles} value={roleIds} onChange={setRoleIds} canGrantSuper={canGrantSuper} error={errors.roleIds} />
        <AdminButton type="submit" disabled={pending}>
          Save
        </AdminButton>
      </form>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-700">Access</h2>
        <div className="flex flex-wrap gap-2">
          {user.status === "invited" && (
            <AdminButton variant="secondary" disabled={pending} onClick={() => issue("invite")}>
              New invitation link
            </AdminButton>
          )}
          {user.status === "active" && (
            <AdminButton variant="secondary" disabled={pending} onClick={() => issue("reset")}>
              Create password reset link
            </AdminButton>
          )}
          {user.mfaEnabled && !isSelf && (
            <AdminButton variant="secondary" disabled={pending} onClick={() => patch({ resetMfa: true }, "MFA reset. The user must enrol again and has been signed out.")}>
              Reset MFA
            </AdminButton>
          )}
          {!isSelf && user.status !== "deactivated" && (
            <AdminButton variant="danger" disabled={pending} onClick={() => patch({ status: "deactivated" }, "Account deactivated and signed out everywhere.")}>
              Deactivate
            </AdminButton>
          )}
          {user.status === "deactivated" && (
            <AdminButton variant="primary" disabled={pending} onClick={() => patch({ status: "active" }, "Account reactivated.")}>
              Reactivate
            </AdminButton>
          )}
        </div>
        {link && <OneTimeLink link={link.url} purpose={link.purpose} />}
      </section>
    </div>
  );
}
