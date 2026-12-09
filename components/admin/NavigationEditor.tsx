"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AdminButton, FormMessage } from "@/components/admin/fields";
import { useAdminApi } from "@/hooks/useAdminApi";
import { footerSchema, isNavProblem, navigationSchema, type NavLinkCheck } from "@/lib/validation/navigation";

export interface NavDestination {
  href: string;
  label: string;
  group: string;
  note?: string;
}

type Child = { label: string; href: string; visible: boolean };
type Item = Child & { children: Child[]; autoCategories?: boolean };
type InitialItem = { label: string; href?: string; visible: boolean; autoCategories?: boolean; children: Child[] };

const STATUS_STYLE: Record<string, string> = {
  ok: "text-emerald-700",
  external: "text-slate-500",
  token: "text-slate-500",
  unpublished: "text-amber-800",
  missing: "text-red-700",
  token_unset: "text-amber-800",
};

/**
 * Menu editor with draft → publish. `variant="main"` edits the header menu
 * (items with links and optional dropdowns); `variant="footer"` edits the
 * footer columns (a heading, optional automatic course categories, and links).
 */
export default function NavigationEditor({
  initial,
  hasDraft,
  destinations,
  variant = "main",
  available = true,
}: {
  initial: InitialItem[];
  hasDraft: boolean;
  destinations: NavDestination[];
  variant?: "main" | "footer";
  /** False when the database has not been migrated for this menu yet. */
  available?: boolean;
}) {
  const footer = variant === "footer";
  const endpoint = footer ? "/api/admin/navigation/footer" : "/api/admin/navigation";
  const T = footer
    ? { noun: "column", menu: "footer", maxItems: 5, childLabel: "Link label", addChild: "+ Add link", addItem: "+ Add column", publish: "Publish footer", itemLabel: "Column heading" }
    : { noun: "menu item", menu: "menu", maxItems: 12, childLabel: "Submenu label", addChild: "+ Add submenu item", addItem: "+ Add menu item", publish: "Publish menu", itemLabel: "Label" };
  const schema = footer ? footerSchema : navigationSchema;
  const { call, pending } = useAdminApi();
  // Background link checks use their own request state so they never disable Save or Publish.
  const { call: checkCall } = useAdminApi();
  const [items, setItems] = useState<Item[]>(
    initial.map((i) => ({ label: i.label, href: i.href ?? "", visible: i.visible, autoCategories: i.autoCategories ?? false, children: i.children.map((c) => ({ ...c })) }))
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: "error" | "success" | "info"; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [draftSaved, setDraftSaved] = useState(hasDraft);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [checks, setChecks] = useState<Record<string, NavLinkCheck>>({});
  const [preview, setPreview] = useState<"desktop" | "mobile">("desktop");
  const checkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const update = (next: Item[]) => {
    setItems(next);
    setDirty(true);
  };
  const patch = (i: number, p: Partial<Item>) => update(items.map((it, j) => (j === i ? { ...it, ...p } : it)));
  const patchChild = (i: number, c: number, p: Partial<Child>) => patch(i, { children: items[i].children.map((ch, k) => (k === c ? { ...ch, ...p } : ch)) });
  const move = <T,>(list: T[], i: number, d: -1 | 1): T[] => {
    const next = [...list];
    const [it] = next.splice(i, 1);
    next.splice(i + d, 0, it);
    return next;
  };

  /** The items in the shape the API expects for this menu. */
  const payload = (list: Item[]) =>
    footer ? list.map((i) => ({ label: i.label, visible: i.visible, autoCategories: Boolean(i.autoCategories), children: i.children })) : list.map((i) => ({ label: i.label, href: i.href, visible: i.visible, children: i.children }));

  // Check links shortly after each change (read-only request).
  const hrefKey = useMemo(() => JSON.stringify(items.map((i) => [i.href, i.children.map((c) => c.href)])), [items]);
  useEffect(() => {
    if (!available) return;
    const parsed = schema.safeParse({ items: payload(items) });
    if (!parsed.success) return;
    // The checker takes main-menu items; footer columns are sent with a placeholder link of their own.
    const toCheck = footer ? payload(items).map((c) => ({ label: c.label, href: "/", visible: c.visible, children: c.children })) : parsed.data.items;
    if (checkTimer.current) clearTimeout(checkTimer.current);
    checkTimer.current = setTimeout(async () => {
      const res = await checkCall<{ links: Record<string, NavLinkCheck> }>("POST", "/api/admin/navigation/check", { items: toCheck }, { refresh: false });
      if (res.ok) setChecks(res.data.links);
    }, 400);
    return () => {
      if (checkTimer.current) clearTimeout(checkTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-check only when links change
  }, [hrefKey]);

  const problems = Object.values(checks).filter((c) => isNavProblem(c.status));

  async function submit(action: "draft" | "publish") {
    setMsg(null);
    const parsed = schema.safeParse({ items: payload(items) });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[i.path.join(".")] ??= i.message;
      setErrors(errs);
      setConfirmPublish(false);
      return setMsg({ kind: "error", text: "Please correct the highlighted fields." });
    }
    const res = await call("PUT", endpoint, { items: parsed.data.items, action });
    setConfirmPublish(false);
    if (!res.ok) {
      setErrors(res.fieldErrors);
      return setMsg({ kind: "error", text: res.message });
    }
    setErrors({});
    setDirty(false);
    setDraftSaved(action === "draft");
    setMsg(
      action === "publish"
        ? { kind: "success", text: `${footer ? "Footer" : "Navigation"} published. The website now shows these items (hidden items and links to unpublished pages are left out).` }
        : { kind: "success", text: `Draft saved. Visitors still see the published ${T.menu} until you publish.` }
    );
  }

  async function discard() {
    const res = await call("DELETE", endpoint);
    if (!res.ok) return setMsg({ kind: "error", text: res.message });
    setMsg({ kind: "info", text: `Draft discarded. Reloading the published ${T.menu}…` });
    window.location.reload();
  }

  const groups = [...new Set(destinations.map((d) => d.group))];
  const linkField = ({ value, onChange, err, id }: { value: string; onChange: (v: string) => void; err?: string; id: string }) => {
    const check = checks[value];
    const known = destinations.some((d) => d.href === value);
    return (
      <div className="min-w-64 flex-1">
        <label htmlFor={`${id}-pick`} className="text-xs font-medium text-slate-600">
          Destination
        </label>
        <div className="mt-1 flex gap-2">
          <select id={`${id}-pick`} value={known ? value : "__custom"} onChange={(e) => e.target.value !== "__custom" && onChange(e.target.value)} className="admin-input h-9 w-56 py-1">
            {groups.map((g) => (
              <optgroup key={g} label={g}>
                {destinations
                  .filter((d) => d.group === g)
                  .map((d) => (
                    <option key={d.href} value={d.href}>
                      {d.label}
                      {d.note ? ` (${d.note})` : ""}
                    </option>
                  ))}
              </optgroup>
            ))}
            <option value="__custom">Custom URL…</option>
          </select>
          <input
            aria-label="Link URL"
            value={value}
            maxLength={500}
            onChange={(e) => onChange(e.target.value)}
            className="admin-input h-9 flex-1 py-1"
            aria-invalid={err ? true : undefined}
            placeholder="/path or https://…"
          />
        </div>
        {err && <span className="block text-xs text-red-700">{err}</span>}
        {check && !err && <span className={`mt-1 block text-xs ${STATUS_STYLE[check.status]}`}>{isNavProblem(check.status) ? `⚠ ${check.message}` : check.message}</span>}
      </div>
    );
  };

  const live = items.filter((i) => i.visible);

  if (!available)
    return (
      <FormMessage kind="info">
        The {T.menu} cannot be edited yet: the database needs update 007 (new settings rows). Until then the website shows the built-in {T.menu}.
      </FormMessage>
    );

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit("draft");
        }}
      >
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-slate-200 bg-white px-4 py-3 text-sm">
          <span className={`inline-flex items-center gap-1.5 font-medium ${draftSaved || dirty ? "text-amber-800" : "text-emerald-700"}`}>
            <span aria-hidden="true" className={`h-2 w-2 rounded-full ${draftSaved || dirty ? "bg-amber-500" : "bg-emerald-500"}`} />
            {dirty ? "Unsaved changes" : draftSaved ? "Draft saved, not yet published" : `Showing the published ${T.menu}`}
          </span>
          <span className="text-slate-500">
            {footer
              ? "Footer text, contact details and social links are set in Settings → Header and footer. Links to empty settings (for example Login help) stay hidden until the setting is filled in."
              : "The logo always links to the home page. Learner Login is a separate button in the header (its text is set in Settings → Header and footer)."}
          </span>
        </div>
        {msg && <FormMessage kind={msg.kind}>{msg.text}</FormMessage>}
        {problems.length > 0 && (
          <FormMessage kind="error">
            {problems.length} link{problems.length === 1 ? "" : "s"} point to a page visitors cannot open. Those items are hidden on the website until fixed.
          </FormMessage>
        )}

        <ol className="space-y-3">
          {items.map((it, i) => (
            <li key={i} className={`rounded-lg border p-3 ${it.visible ? "border-slate-200 bg-white" : "border-dashed border-slate-300 bg-slate-50"}`}>
              <div className="flex flex-wrap items-start gap-3">
                <label className="text-xs font-medium text-slate-600">
                  {T.itemLabel}
                  <input
                    value={it.label}
                    maxLength={40}
                    onChange={(e) => patch(i, { label: e.target.value })}
                    className="admin-input mt-1 h-9 w-44 py-1"
                    aria-invalid={errors[`items.${i}.label`] ? true : undefined}
                  />
                  {errors[`items.${i}.label`] && <span className="block text-red-700">{errors[`items.${i}.label`]}</span>}
                </label>
                {footer ? (
                  <label className="flex min-w-64 flex-1 items-center gap-2 self-end pb-2 text-sm text-slate-700">
                    <input type="checkbox" checked={Boolean(it.autoCategories)} onChange={(e) => patch(i, { autoCategories: e.target.checked })} className="h-4 w-4" />
                    List course categories automatically (up to 6, before the links below)
                  </label>
                ) : (
                  linkField({ id: `${variant}-${i}`, value: it.href, onChange: (v) => patch(i, { href: v }), err: errors[`items.${i}.href`] })
                )}
                <span className="flex gap-1 self-end">
                  <AdminButton variant="secondary" className="h-9 px-2" disabled={i === 0} onClick={() => update(move(items, i, -1))} aria-label={`Move ${it.label || "item"} up`}>
                    ↑
                  </AdminButton>
                  <AdminButton variant="secondary" className="h-9 px-2" disabled={i === items.length - 1} onClick={() => update(move(items, i, 1))} aria-label={`Move ${it.label || "item"} down`}>
                    ↓
                  </AdminButton>
                  <AdminButton variant="secondary" className="h-9 px-2" onClick={() => patch(i, { visible: !it.visible })} aria-pressed={!it.visible} aria-label={`${it.visible ? "Hide" : "Show"} ${it.label || "item"}`}>
                    {it.visible ? "Hide" : "Show"}
                  </AdminButton>
                  <AdminButton variant="secondary" className="h-9 px-2 text-red-700" onClick={() => update(items.filter((_, j) => j !== i))} aria-label={`Remove ${it.label || "item"}`}>
                    Remove
                  </AdminButton>
                </span>
              </div>

              {it.children.length > 0 && (
                <ol className="mt-3 space-y-2 border-l-2 border-gold-400 pl-4" aria-label={`${footer ? "Links in" : "Submenu of"} ${it.label || T.noun}`}>
                  {it.children.map((c, k) => (
                    <li key={k} className={`flex flex-wrap items-start gap-3 rounded-md p-2 ${c.visible ? "bg-slate-50" : "bg-slate-100 opacity-70"}`}>
                      <label className="text-xs font-medium text-slate-600">
                        {T.childLabel}
                        <input value={c.label} maxLength={40} onChange={(e) => patchChild(i, k, { label: e.target.value })} className="admin-input mt-1 h-9 w-40 py-1" aria-invalid={errors[`items.${i}.children.${k}.label`] ? true : undefined} />
                        {errors[`items.${i}.children.${k}.label`] && <span className="block text-red-700">{errors[`items.${i}.children.${k}.label`]}</span>}
                      </label>
                      {linkField({ id: `${variant}-${i}-${k}`, value: c.href, onChange: (v) => patchChild(i, k, { href: v }), err: errors[`items.${i}.children.${k}.href`] })}
                      <span className="flex gap-1 self-end">
                        <AdminButton variant="secondary" className="h-9 px-2" disabled={k === 0} onClick={() => patch(i, { children: move(it.children, k, -1) })} aria-label={`Move ${c.label || "submenu item"} up`}>
                          ↑
                        </AdminButton>
                        <AdminButton variant="secondary" className="h-9 px-2" disabled={k === it.children.length - 1} onClick={() => patch(i, { children: move(it.children, k, 1) })} aria-label={`Move ${c.label || "submenu item"} down`}>
                          ↓
                        </AdminButton>
                        <AdminButton variant="secondary" className="h-9 px-2" onClick={() => patchChild(i, k, { visible: !c.visible })} aria-label={`${c.visible ? "Hide" : "Show"} ${c.label || "submenu item"}`}>
                          {c.visible ? "Hide" : "Show"}
                        </AdminButton>
                        <AdminButton variant="secondary" className="h-9 px-2 text-red-700" onClick={() => patch(i, { children: it.children.filter((_, x) => x !== k) })} aria-label={`Remove ${c.label || "submenu item"}`}>
                          Remove
                        </AdminButton>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
              <AdminButton variant="secondary" className="mt-3 h-8 text-xs" disabled={it.children.length >= 10} onClick={() => patch(i, { children: [...it.children, { label: "", href: "/", visible: true }] })}>
                {T.addChild}
              </AdminButton>
            </li>
          ))}
        </ol>
        {errors.items && <p className="text-sm text-red-700">{errors.items}</p>}

        <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur">
          <AdminButton
            variant="secondary"
            disabled={items.length >= T.maxItems}
            onClick={() => update([...items, footer ? { label: "", href: "", visible: true, autoCategories: false, children: [{ label: "", href: "/", visible: true }] } : { label: "", href: "/", visible: true, children: [] }])}
          >
            {T.addItem}
          </AdminButton>
          <span className="flex-1" />
          {draftSaved && !dirty && (
            <AdminButton variant="secondary" disabled={pending} onClick={() => void discard()}>
              Discard draft
            </AdminButton>
          )}
          <AdminButton type="submit" variant="secondary" disabled={pending || !dirty}>
            Save draft
          </AdminButton>
          <AdminButton variant="gold" disabled={pending} onClick={() => setConfirmPublish(true)}>
            {T.publish}
          </AdminButton>
        </div>
        {confirmPublish && (
          <div role="alertdialog" aria-label={T.publish} className="flex flex-wrap items-center gap-3 rounded-md border border-gold-400 bg-gold-50 p-3 text-sm text-navy-950">
            Publish this {T.menu} to the website now?{problems.length ? ` ${problems.length} broken or unpublished link(s) will stay hidden.` : ""}
            <AdminButton variant="gold" className="h-8" disabled={pending} onClick={() => void submit("publish")}>
              Confirm: {T.publish.toLowerCase()}
            </AdminButton>
            <AdminButton variant="secondary" className="h-8" onClick={() => setConfirmPublish(false)}>
              Cancel
            </AdminButton>
          </div>
        )}
      </form>

      <aside aria-labelledby={`${variant}-preview-h`} className="space-y-3 xl:sticky xl:top-6 xl:self-start">
        <div className="flex items-center justify-between">
          <h2 id={`${variant}-preview-h`} className="text-sm font-semibold uppercase tracking-wide text-slate-600">
            Preview
          </h2>
          <div role="group" aria-label="Preview size" className="flex rounded-md border border-slate-300 bg-white p-0.5 text-xs">
            {(["desktop", "mobile"] as const).map((p) => (
              <button key={p} type="button" aria-pressed={preview === p} onClick={() => setPreview(p)} className={`rounded px-2 py-1 capitalize ${preview === p ? "bg-navy-900 text-white" : "text-slate-700"}`}>
                {p}
              </button>
            ))}
          </div>
        </div>
        {footer ? (
          <div className={`grid gap-4 rounded-lg bg-navy-950 p-4 text-xs text-navy-100 shadow-sm ${preview === "desktop" ? "grid-cols-2" : "grid-cols-1"}`} aria-hidden="true">
            {live.map((col, i) => (
              <div key={i}>
                <p className="font-semibold uppercase tracking-wider text-white">{col.label || "…"}</p>
                <ul className="mt-1 space-y-0.5">
                  {col.autoCategories && <li className="italic text-navy-300">Course categories (automatic)</li>}
                  {col.children
                    .filter((c) => c.visible)
                    .map((c, k) => (
                      <li key={k} className={isNavProblem(checks[c.href]?.status ?? "ok") ? "text-red-300 line-through" : ""}>
                        {c.label || "…"}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm" aria-hidden="true">
          <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
            <span className="font-display text-sm font-extrabold tracking-wide text-navy-900">RULINGMIND</span>
            <span className="rounded bg-navy-900 px-2 py-1 text-[0.65rem] font-semibold text-white">{preview === "desktop" ? "Learner Login" : "Menu"}</span>
          </div>
          {preview === "desktop" ? (
            <ul className="flex flex-wrap gap-x-3 gap-y-2 p-3 text-xs font-medium text-navy-900">
              {live.map((it, i) => (
                <li key={i} className={isNavProblem(checks[it.href]?.status ?? "ok") && !it.children.length ? "text-red-600 line-through" : ""}>
                  {it.label || "…"}
                  {it.children.filter((c) => c.visible).length > 0 && (
                    <>
                      {" ▾"}
                      <ul className="mt-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 font-normal">
                        {it.children
                          .filter((c) => c.visible)
                          .map((c, k) => (
                            <li key={k} className={isNavProblem(checks[c.href]?.status ?? "ok") ? "text-red-600 line-through" : ""}>
                              {c.label || "…"}
                            </li>
                          ))}
                      </ul>
                    </>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm text-navy-900">
              {live.map((it, i) => (
                <li key={i} className="px-3 py-2">
                  {it.label || "…"}
                  {it.children
                    .filter((c) => c.visible)
                    .map((c, k) => (
                      <span key={k} className="block pl-3 pt-1 text-xs text-slate-600">
                        {c.label || "…"}
                      </span>
                    ))}
                </li>
              ))}
              <li className="px-3 py-2 font-semibold">Learner Login</li>
            </ul>
          )}
        </div>
        )}
        <p className="text-xs text-slate-500">Hidden items are left out. Crossed-out items point to pages visitors cannot open and will not appear.</p>
      </aside>
    </div>
  );
}
