"use client";

import { useState } from "react";
import { AdminButton, Card, FormMessage, TextInput } from "@/components/admin/fields";
import { useAdminApi } from "@/hooks/useAdminApi";

export function ChangePasswordForm() {
  const { call, pending } = useAdminApi();
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  return (
    <Card title="Change password">
      <form
        noValidate
        className="max-w-md space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setMsg(null);
          const res = await call("POST", "/api/admin/account/password", { currentPassword, newPassword, confirm }, { refresh: false });
          if (!res.ok) {
            setErrors(res.fieldErrors);
            return setMsg({ kind: "error", text: res.message });
          }
          setErrors({});
          setCurrent("");
          setNext("");
          setConfirm("");
          setMsg({ kind: "success", text: "Password changed. Your other sessions were signed out." });
        }}
      >
        <TextInput label="Current password" type="password" autoComplete="current-password" value={currentPassword} onChange={setCurrent} error={errors.currentPassword} required />
        <TextInput label="New password" type="password" autoComplete="new-password" value={newPassword} onChange={setNext} error={errors.newPassword} hint="At least 12 characters." required />
        <TextInput label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={setConfirm} error={errors.confirm} required />
        <AdminButton type="submit" disabled={pending}>
          Change password
        </AdminButton>
        {msg && <FormMessage kind={msg.kind}>{msg.text}</FormMessage>}
      </form>
    </Card>
  );
}

export function MfaSettings({ enabled }: { enabled: boolean }) {
  const { call, pending } = useAdminApi();
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [disabling, setDisabling] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  return (
    <Card title="Two-step verification (MFA)">
      <p className="mb-4 text-sm text-slate-700">
        Status: <strong>{enabled ? "On" : "Off"}</strong>. Use an authenticator app (time-based one-time codes). Strongly recommended for every administrator and required by policy for Super Admins.
      </p>
      {msg && (
        <div className="mb-4">
          <FormMessage kind={msg.kind}>{msg.text}</FormMessage>
        </div>
      )}
      {!enabled && !setup && (
        <AdminButton
          disabled={pending}
          onClick={async () => {
            setMsg(null);
            const res = await call<{ secret: string; uri: string }>("POST", "/api/admin/account/mfa", { action: "begin" }, { refresh: false });
            if (res.ok) setSetup(res.data);
            else setMsg({ kind: "error", text: res.message });
          }}
        >
          Set up MFA
        </AdminButton>
      )}
      {!enabled && setup && (
        <form
          noValidate
          className="max-w-md space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await call("POST", "/api/admin/account/mfa", { action: "confirm", code: code.replace(/\s/g, "") });
            if (!res.ok) return setMsg({ kind: "error", text: res.message });
            setSetup(null);
            setCode("");
            setMsg({ kind: "success", text: "MFA is now on. You will be asked for a code at each sign-in." });
          }}
        >
          <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">
            <li>
              In your authenticator app, add an account and choose <em>enter a setup key</em>.
            </li>
            <li>
              Enter this key (time-based):
              <code className="mt-1 block break-all rounded bg-slate-100 px-2 py-1 font-mono text-sm tracking-wider text-navy-900">{setup.secret.match(/.{1,4}/g)?.join(" ")}</code>
            </li>
            <li>
              Or, if your app accepts a link, use:{" "}
              <a href={setup.uri} className="break-all text-navy-800 underline">
                otpauth link
              </a>
            </li>
            <li>Enter the 6-digit code it shows.</li>
          </ol>
          <TextInput label="6-digit code" value={code} onChange={setCode} autoComplete="one-time-code" maxLength={7} required />
          <AdminButton type="submit" disabled={pending}>
            Turn on MFA
          </AdminButton>
        </form>
      )}
      {enabled && !disabling && (
        <AdminButton variant="secondary" onClick={() => setDisabling(true)}>
          Turn off MFA…
        </AdminButton>
      )}
      {enabled && disabling && (
        <form
          noValidate
          className="max-w-md space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await call("POST", "/api/admin/account/mfa", { action: "disable", password, code: code.replace(/\s/g, "") });
            if (!res.ok) return setMsg({ kind: "error", text: res.message });
            setDisabling(false);
            setPassword("");
            setCode("");
            setMsg({ kind: "success", text: "MFA turned off." });
          }}
        >
          <TextInput label="Password" type="password" autoComplete="current-password" value={password} onChange={setPassword} required />
          <TextInput label="Current 6-digit code" value={code} onChange={setCode} autoComplete="one-time-code" maxLength={7} required />
          <div className="flex gap-2">
            <AdminButton type="submit" variant="danger" disabled={pending}>
              Turn off MFA
            </AdminButton>
            <AdminButton variant="secondary" onClick={() => setDisabling(false)}>
              Cancel
            </AdminButton>
          </div>
        </form>
      )}
    </Card>
  );
}
