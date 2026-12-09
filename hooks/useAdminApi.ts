"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; message: string; fieldErrors: Record<string, string> };

/**
 * JSON calls to the admin API from Client Components. Sends same-origin
 * credentials (the SameSite=Strict session cookie), maps validation errors to
 * fields, refreshes Server Component data after mutations, and sends the
 * user to the login page when the session has expired.
 */
export function useAdminApi() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const call = useCallback(
    async <T = unknown>(method: "POST" | "PUT" | "PATCH" | "DELETE", url: string, body?: unknown, opts: { refresh?: boolean } = {}): Promise<ApiResult<T>> => {
      setPending(true);
      try {
        const isForm = body instanceof FormData;
        const res = await fetch(url, {
          method,
          credentials: "same-origin",
          headers: isForm ? { Accept: "application/json" } : { "Content-Type": "application/json", Accept: "application/json" },
          body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
        });
        const json = await res.json().catch(() => null);
        if (res.status === 401 && json?.error?.code === "unauthorized") {
          router.push("/admin/login");
          return { ok: false, status: 401, message: "Your session has expired. Please sign in again.", fieldErrors: {} };
        }
        if (!res.ok || !json?.ok) {
          const details = json?.error?.details;
          return {
            ok: false,
            status: res.status,
            message: json?.error?.message ?? `Request failed (${res.status})`,
            fieldErrors: details && typeof details === "object" ? (details as Record<string, string>) : {},
          };
        }
        if (opts.refresh !== false) router.refresh();
        return { ok: true, data: json.data as T };
      } catch {
        return { ok: false, status: 0, message: "Could not reach the server. Check your connection.", fieldErrors: {} };
      } finally {
        setPending(false);
      }
    },
    [router]
  );

  return { call, pending };
}
