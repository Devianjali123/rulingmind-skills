import "server-only";
import "@/lib/validation/zod-setup";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { DatabaseUnavailableError } from "@/lib/db";

/**
 * Centralised API error handling. Route handlers throw ApiError (or let
 * validation/database errors bubble) and `handle()` converts them into
 * consistent JSON responses without leaking internal details.
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
    public headers?: Record<string, string>
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const badRequest = (msg: string, details?: unknown) => new ApiError(400, "bad_request", msg, details);
export const unauthorized = (msg = "Authentication required") => new ApiError(401, "unauthorized", msg);
export const forbidden = (msg = "You do not have permission to do this") => new ApiError(403, "forbidden", msg);
export const notFound = (msg = "Not found") => new ApiError(404, "not_found", msg);
export const conflict = (msg: string) => new ApiError(409, "conflict", msg);

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

export function ok<T>(data: T, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json({ ok: true, data }, { status, headers: { ...NO_STORE, ...headers } });
}

export function errorResponse(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { ok: false, error: { code: err.code, message: err.message, details: err.details } },
      { status: err.status, headers: { ...NO_STORE, ...(err.headers ?? {}) } }
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      { ok: false, error: { code: "validation_error", message: "Please check the highlighted fields.", details: fieldErrors(err) } },
      { status: 400, headers: NO_STORE }
    );
  }
  if (err instanceof DatabaseUnavailableError) {
    console.error("[api] database unavailable:", err.message);
    return NextResponse.json(
      { ok: false, error: { code: "service_unavailable", message: "The service is temporarily unavailable. Please try again later." } },
      { status: 503, headers: { ...NO_STORE, "Retry-After": "60" } }
    );
  }
  const id = crypto.randomUUID();
  console.error(`[api] unhandled error ${id}:`, err);
  return NextResponse.json(
    { ok: false, error: { code: "internal_error", message: `Something went wrong. Reference: ${id}` } },
    { status: 500, headers: NO_STORE }
  );
}

/** Flatten Zod issues to { "field.path": "message" } (first message per field). */
export function fieldErrors(err: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Wrap a route handler with centralised error handling. */
export function handle<C = unknown>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

/** Read and validate a JSON body with a size limit. */
export async function readJson<T>(req: Request, schema: ZodType<T>, maxBytes = 64 * 1024): Promise<T> {
  const type = req.headers.get("content-type") || "";
  if (!type.toLowerCase().startsWith("application/json")) {
    throw new ApiError(415, "unsupported_media_type", "Content-Type must be application/json");
  }
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > maxBytes) throw new ApiError(413, "payload_too_large", "Request body is too large");
  const text = await req.text();
  if (Buffer.byteLength(text) > maxBytes) throw new ApiError(413, "payload_too_large", "Request body is too large");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw badRequest("Request body is not valid JSON");
  }
  return schema.parse(body);
}

/** Parse a positive integer route param or throw 404. */
export function intParam(value: string): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) throw notFound();
  return n;
}
