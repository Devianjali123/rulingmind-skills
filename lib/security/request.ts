import "server-only";
import crypto from "node:crypto";
import { ipHashSecret, trustedIpHeader } from "@/lib/env";

/**
 * Client IP, only from a header we have been told to trust
 * (e.g. TRUSTED_IP_HEADER=cf-connecting-ip behind Cloudflare).
 */
export function clientIp(headers: Headers): string {
  const header = trustedIpHeader();
  if (!header) return "unknown";
  const value = headers.get(header);
  if (!value) return "unknown";
  return value.split(",")[0].trim().slice(0, 64) || "unknown";
}

/** Keyed hash — we never store raw IP addresses. */
export function hashIp(ip: string): string | null {
  if (!ip || ip === "unknown") return null;
  return crypto.createHmac("sha256", ipHashSecret()).update(`ip:${ip}`).digest("hex");
}

/** Stable keyed hash of a normalised email, kept as consent/erasure evidence. */
export function hashEmail(email: string): string {
  return crypto.createHmac("sha256", ipHashSecret()).update(`email:${email.trim().toLowerCase()}`).digest("hex");
}

export function userAgent(headers: Headers): string | null {
  const ua = headers.get("user-agent");
  return ua ? ua.slice(0, 255) : null;
}

export function requestPath(req: Request): string {
  try {
    return new URL(req.url).pathname.slice(0, 255);
  } catch {
    return "";
  }
}
