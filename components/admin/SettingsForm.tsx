"use client";

import { useState } from "react";
import { AdminButton, Card, FormMessage, Select, TextArea, TextInput } from "@/components/admin/fields";
import { useAdminApi } from "@/hooks/useAdminApi";

type Setting = { key: string; value: string; type: string; label: string; description: string | null };

const GROUP_TITLES: Record<string, string> = {
  contact: "Contact details",
  legal: "Legal entity",
  social: "Social media",
  links: "Links",
  layout: "Header and footer",
  seo: "Search engines",
  integrations: "Integrations & notifications",
  privacy: "Privacy notice",
  retention: "Data retention (proposed — confirm with legal review)",
};

export default function SettingsForm({ group, settings, editable }: { group: string; settings: Setting[]; editable: boolean }) {
  const { call, pending } = useAdminApi();
  const [values, setValues] = useState<Record<string, string>>(Object.fromEntries(settings.map((s) => [s.key, s.value])));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const set = (k: string, v: string) => setValues((x) => ({ ...x, [k]: v }));

  return (
    <Card title={GROUP_TITLES[group] ?? group}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setMsg(null);
          const changed = Object.fromEntries(settings.filter((s) => values[s.key] !== s.value).map((s) => [s.key, values[s.key] === "" ? null : values[s.key]]));
          if (!Object.keys(changed).length) return setMsg({ kind: "success", text: "No changes to save." });
          const res = await call("PUT", "/api/admin/settings", { values: changed });
          if (!res.ok) {
            setErrors(res.fieldErrors);
            return setMsg({ kind: "error", text: res.message });
          }
          setErrors({});
          setMsg({ kind: "success", text: "Settings saved." });
        }}
      >
        <fieldset disabled={!editable} className="grid gap-4 md:grid-cols-2">
          {settings.map((s) => {
            const common = { label: s.label, hint: s.description ?? undefined, error: errors[s.key], value: values[s.key] ?? "", onChange: (v: string) => set(s.key, v) };
            if (s.type === "text" || s.type === "json") return <TextArea key={s.key} {...common} rows={s.type === "json" ? 6 : 3} className="md:col-span-2" />;
            if (s.type === "boolean")
              return (
                <Select
                  key={s.key}
                  {...common}
                  options={[
                    { value: "true", label: "Yes" },
                    { value: "false", label: "No" },
                  ]}
                  emptyLabel="— Not set —"
                />
              );
            return <TextInput key={s.key} {...common} type={s.type === "email" ? "email" : s.type === "number" ? "number" : s.type === "url" ? "url" : "text"} />;
          })}
        </fieldset>
        {editable ? (
          <AdminButton type="submit" disabled={pending}>
            Save {GROUP_TITLES[group]?.split(" (")[0].toLowerCase() ?? group}
          </AdminButton>
        ) : (
          <p className="text-xs text-slate-500">Your role can view but not change these settings.</p>
        )}
        {msg && <FormMessage kind={msg.kind}>{msg.text}</FormMessage>}
      </form>
    </Card>
  );
}

export function RetentionRunner() {
  const { call, pending } = useAdminApi();
  const [result, setResult] = useState<Record<string, number> | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <Card title="Run retention now">
      <p className="text-sm text-slate-700">
        Applies the retention periods above: deletes spam, anonymises closed enquiries and old privacy requests, and removes expired sessions, tokens and old logs. Schedule it daily in
        production using <code className="rounded bg-slate-100 px-1">POST /api/cron/retention</code> with the CRON_SECRET.
      </p>
      <div className="mt-3">
        <AdminButton
          variant="secondary"
          disabled={pending}
          onClick={async () => {
            setError(null);
            const res = await call<Record<string, number>>("POST", "/api/admin/maintenance/retention");
            if (res.ok) setResult(res.data);
            else setError(res.message);
          }}
        >
          {pending ? "Running…" : "Run retention job"}
        </AdminButton>
      </div>
      {error && <p className="mt-2 text-sm text-red-700" role="alert">{error}</p>}
      {result && (
        <ul className="mt-3 grid gap-1 text-sm sm:grid-cols-2" role="status">
          {Object.entries(result).map(([k, v]) => (
            <li key={k}>
              {k.replace(/([A-Z])/g, " $1").toLowerCase()}: <strong>{v}</strong>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
