import type { ApiResponse } from "@/types";

/**
 * Minimal fetch wrapper for future backend calls.
 * The backend is NOT built yet — this only establishes the calling pattern.
 *
 * Planned hardening (see SECURITY-PLAN.md): CSRF token header, auth handling,
 * request timeouts and consistent error mapping.
 */
const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api";
const DEFAULT_TIMEOUT_MS = 10_000;

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<ApiResponse<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...init.headers,
      },
      signal: controller.signal,
    });

    const isJson = res.headers.get("content-type")?.includes("application/json");
    const body = isJson ? await res.json() : undefined;

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: (body as { error?: string } | undefined)?.error ?? res.statusText,
      };
    }
    return { ok: true, status: res.status, data: body as T };
  } catch (err) {
    const aborted = err instanceof DOMException && err.name === "AbortError";
    return {
      ok: false,
      status: 0,
      error: aborted ? "Request timed out" : "Network error",
    };
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  get: <T>(path: string) => apiRequest<T>(path, { method: "GET" }),
  post: <T>(path: string, data: unknown) =>
    apiRequest<T>(path, { method: "POST", body: JSON.stringify(data) }),
};
