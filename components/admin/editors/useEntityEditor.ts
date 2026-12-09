"use client";

import "@/lib/validation/zod-setup";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ZodType } from "zod";
import { useAdminApi } from "@/hooks/useAdminApi";

type Values = Record<string, unknown>;

const OUTCOME_MESSAGE: Record<string, string> = {
  updated: "Saved.",
  updated_reset_to_draft: "Saved. Because this item was approved, it has returned to draft and must be submitted for approval again.",
  revision_submitted: "Saved as proposed changes. They will appear on the website after an approver accepts them.",
};

type Message = { kind: "error" | "success"; text: string };

/**
 * The editor pages key each editor by the record's updatedAt, so a successful save (which refreshes the page
 * data) remounts the editor with the saved values. That remount would discard the success message, so the
 * message is kept here, per item, until the remounted editor has shown it. Written only from event handlers
 * in the browser and read only on client-side remounts, so server rendering and hydration never see it.
 */
const pendingSuccess = new Map<string, Message & { at: number }>();
const FLASH_MS = 15_000;
const takeFlash = (key: string): Message | null => {
  const f = pendingSuccess.get(key);
  return f && Date.now() - f.at < FLASH_MS ? { kind: f.kind, text: f.text } : null;
};

/** Form state, client validation and save logic shared by the course, article and page editors. */
export function useEntityEditor<T extends Values>({
  type,
  id,
  initial,
  schema,
  toPayload,
  basePath,
}: {
  type: "course" | "article" | "page";
  id: number | null;
  initial: T;
  schema: ZodType;
  toPayload: (v: T) => unknown;
  basePath: string;
}) {
  const router = useRouter();
  const { call, pending } = useAdminApi();
  const [values, setValues] = useState<T>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const flashKey = `${type}:${id ?? "new"}`;
  const [message, setMessage] = useState<Message | null>(() => takeFlash(flashKey));
  // Shown once: forget it after this mount so it does not reappear on a later visit.
  useEffect(() => {
    pendingSuccess.delete(flashKey);
  }, [flashKey]);
  const [dirty, setDirty] = useState(false);

  const set = <K extends keyof T>(key: K, value: T[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setDirty(true);
  };

  /** Validates and saves; resolves to true when the save succeeded. */
  async function save(): Promise<boolean> {
    setMessage(null);
    pendingSuccess.delete(flashKey);
    const payload = toPayload(values);
    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) {
        const k = i.path.join(".") || "_form";
        errs[k] ??= i.message;
      }
      setErrors(errs);
      setMessage({ kind: "error", text: `Please correct ${Object.keys(errs).length} field${Object.keys(errs).length === 1 ? "" : "s"} highlighted below.` });
      return false;
    }
    setErrors({});
    const res = id ? await call<{ outcome: string }>("PUT", `/api/admin/content/${type}/${id}`, payload) : await call<{ id: number }>("POST", `/api/admin/content/${type}`, payload, { refresh: false });
    if (!res.ok) {
      setErrors(res.fieldErrors);
      setMessage({ kind: "error", text: res.message });
      return false;
    }
    setDirty(false);
    if (!id) {
      const newId = (res.data as { id: number }).id;
      pendingSuccess.set(`${type}:${newId}`, { kind: "success", text: "Draft created.", at: Date.now() });
      router.push(`${basePath}/${newId}?created=1`);
      return true;
    }
    const success: Message = { kind: "success", text: OUTCOME_MESSAGE[(res.data as { outcome: string }).outcome] ?? "Saved." };
    pendingSuccess.set(flashKey, { ...success, at: Date.now() });
    setMessage(success);
    return true;
  }

  return { values, set, errors, message, save, pending, dirty };
}

export const str = (v: unknown): string => (v === null || v === undefined ? "" : String(v));
