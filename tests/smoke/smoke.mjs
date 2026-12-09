#!/usr/bin/env node
/**
 * End-to-end smoke test against a RUNNING server.
 *
 *   BASE_URL=http://localhost:3000 node tests/smoke/smoke.mjs
 *
 * Optional admin checks (use a TEST database and a throwaway account only):
 *   SMOKE_ADMIN_EMAIL=... SMOKE_ADMIN_PASSWORD=... (account must be a Super Admin without MFA;
 *   the script enables MFA on it, signs in again with a code, then disables MFA).
 *
 * Exits non-zero on the first failed check. Never prints secrets.
 */
import crypto from "node:crypto";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
const ORIGIN = new URL(BASE).origin;
let passed = 0;

function check(cond, label) {
  if (!cond) {
    console.error(`✗ ${label}`);
    process.exit(1);
  }
  passed++;
  console.log(`✓ ${label}`);
}

class Client {
  cookies = new Map();
  async req(path, { method = "GET", body, origin = ORIGIN, headers = {} } = {}) {
    const h = { Accept: "application/json, text/html", ...headers };
    if (origin) h.Origin = origin;
    if (body !== undefined) h["Content-Type"] = "application/json";
    if (this.cookies.size) h.Cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    const res = await fetch(BASE + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), redirect: "manual" });
    for (const c of res.headers.getSetCookie?.() ?? []) {
      const [pair, ...attrs] = c.split(";");
      const [k, v] = pair.split("=");
      if (!v || attrs.some((a) => /max-age=0|expires=thu, 01 jan 1970/i.test(a.trim()))) this.cookies.delete(k.trim());
      else this.cookies.set(k.trim(), v.trim());
    }
    return res;
  }
  async json(path, opts) {
    const res = await this.req(path, opts);
    return { status: res.status, body: await res.json().catch(() => null), res };
  }
}

// RFC 6238 TOTP (SHA-1, 6 digits, 30 s)
function totp(secret, t = Date.now()) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of secret.replace(/=+$/, "")) bits += alphabet.indexOf(ch).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(t / 30000)));
  const h = crypto.createHmac("sha1", key).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

const anon = new Client();

// ── Public pages, headers, SEO ──────────────────────────────────────────────
for (const p of ["/", "/courses", "/corporate-training", "/college-partnerships", "/projects-workshops", "/about", "/insights", "/contact", "/privacy", "/privacy/requests", "/terms"]) {
  const res = await anon.req(p);
  check(res.status === 200, `GET ${p} → 200`);
  if (p === "/") {
    const csp = res.headers.get("content-security-policy") || "";
    check(/script-src[^;]*'nonce-[A-Za-z0-9+/=]+'/.test(csp) && csp.includes("frame-ancestors 'none'"), "CSP with per-request nonce");
    check(res.headers.get("x-frame-options") === "DENY" && res.headers.get("x-content-type-options") === "nosniff", "X-Frame-Options and nosniff headers");
    const html = await res.text();
    check(html.includes("Building Intelligent Businesses") || html.includes("RULINGMIND"), "homepage shows brand");
  }
}
check((await anon.req("/this-page-does-not-exist")).status === 404, "unknown page → 404");
check((await (await anon.req("/robots.txt")).text()).includes("Disallow: /admin"), "robots.txt disallows /admin");
check((await (await anon.req("/sitemap.xml")).text()).includes("<urlset"), "sitemap.xml renders");
check((await anon.json("/api/health")).status === 200, "health endpoint");

// ── Protected areas without a session ──────────────────────────────────────
const adminRedirect = await anon.req("/admin");
check(adminRedirect.status === 307 && (adminRedirect.headers.get("location") || "").includes("/admin/login"), "/admin redirects to login without a session");
check((await anon.req("/admin/login")).status === 200, "/admin/login renders");
check((await anon.json("/api/admin/enquiries/export")).status === 401, "admin API → 401 without a session");

// ── Public enquiry: CSRF, validation, idempotency ───────────────────────────
const enquiry = {
  formType: "general", name: "Smoke Test", email: "smoke@example.test", enquiryType: "other",
  message: `Automated smoke test ${crypto.randomUUID()}`, privacyAck: true, submissionKey: crypto.randomUUID(), startedAt: Date.now() - 10_000, website: "",
};
check((await anon.json("/api/enquiries", { method: "POST", body: enquiry, origin: "https://evil.example" })).status === 403, "cross-origin enquiry rejected (CSRF)");
check((await anon.json("/api/enquiries", { method: "POST", body: { ...enquiry, email: "not-an-email" } })).status === 400, "invalid enquiry rejected with 400");
const created = await anon.json("/api/enquiries", { method: "POST", body: enquiry });
check(created.status === 201 && /^ENQ-/.test(created.body?.data?.reference), "valid enquiry stored (201 + reference)");
const again = await anon.json("/api/enquiries", { method: "POST", body: enquiry });
check(again.status === 200 && again.body.data.duplicate && again.body.data.reference === created.body.data.reference, "resubmission is idempotent");
const privacy = await anon.json("/api/privacy-requests", {
  method: "POST",
  body: { requestType: "access", name: "Smoke Test", email: "smoke@example.test", submissionKey: crypto.randomUUID() },
});
check(privacy.status === 201 && /^DPR-/.test(privacy.body?.data?.reference), "privacy request stored");

// ── Admin flows (optional) ──────────────────────────────────────────────────
const email = process.env.SMOKE_ADMIN_EMAIL;
const password = process.env.SMOKE_ADMIN_PASSWORD;
if (email && password) {
  const a = new Client();
  check((await a.json("/api/admin/auth/login", { method: "POST", body: { email, password: "wrong password here" } })).status === 401, "wrong password rejected");
  const login = await a.json("/api/admin/auth/login", { method: "POST", body: { email, password } });
  check(login.status === 200 && login.body.data.mfaRequired === false, "admin login");
  const cookieName = [...a.cookies.keys()].find((k) => k.includes("rm_admin"));
  check(Boolean(cookieName), "session cookie set");
  check((await a.req("/admin")).status === 200, "dashboard renders when signed in");
  for (const p of ["/admin/courses", "/admin/courses/new", "/admin/articles", "/admin/pages", "/admin/enquiries", "/admin/privacy-requests", "/admin/reviews", "/admin/users", "/admin/roles", "/admin/settings", "/admin/audit", "/admin/audit?tab=security", "/admin/reports", "/admin/media", "/admin/navigation", "/admin/categories", "/admin/account"]) {
    check((await a.req(p)).status === 200, `GET ${p} → 200`);
  }

  // CSRF with a valid session cookie
  check((await a.json("/api/admin/categories", { method: "POST", body: { name: "X", slug: "x" }, origin: "https://evil.example" })).status === 403, "cross-origin admin mutation rejected even with a session");

  // Category + course through the full workflow
  const slug = `smoke-${Date.now()}`;
  const cat = await a.json("/api/admin/categories", { method: "POST", body: { name: `Smoke ${slug}`, slug, isActive: true } });
  check(cat.status === 201, "category created");
  const course = {
    title: `Smoke Programme ${slug}`, slug, categoryId: cat.body.data.id, programmeType: "course", summary: "Smoke-test summary.",
    level: "beginner", deliveryFormat: "online_live", feeMode: "request", availability: "open", ctaType: "enquire",
    learningOutcomes: ["Do a thing"], modules: [{ title: "Module one" }],
  };
  const c = await a.json("/api/admin/content/course", { method: "POST", body: course });
  check(c.status === 201, "course draft created");
  const id = c.body.data.id;
  check((await a.req(`/courses/${slug}`)).status === 404, "draft course is not public");
  check((await a.req(`/admin/courses/${id}`)).status === 200, "course editor renders");
  for (const action of ["submit", "approve", "publish"]) {
    const r = await a.json(`/api/admin/content/course/${id}/workflow`, { method: "POST", body: { action } });
    check(r.status === 200, `workflow: ${action}`);
  }
  check((await a.req(`/courses/${slug}`)).status === 200, "published course is public");
  check((await (await a.req(`/courses?q=${encodeURIComponent("Smoke Programme")}`)).text()).includes(slug), "course found by catalogue search");
  check((await a.json(`/api/admin/content/course/${id}/workflow`, { method: "POST", body: { action: "archive" } })).status === 200, "workflow: archive");
  check((await a.req(`/courses/${slug}`)).status === 404, "archived course is no longer public");

  // Enquiry management + CSV export
  const list = await (await a.req(`/admin/enquiries?q=${created.body.data.reference}`)).text();
  const m = list.match(/\/admin\/enquiries\/(\d+)/);
  check(Boolean(m), "enquiry visible in admin list");
  check((await a.json(`/api/admin/enquiries/${m[1]}`, { method: "PATCH", body: { status: "in_progress" } })).status === 200, "enquiry status updated");
  check([200, 201].includes((await a.json(`/api/admin/enquiries/${m[1]}/notes`, { method: "POST", body: { note: "Smoke test note" } })).status), "note added");
  const csv = await a.req("/api/admin/enquiries/export");
  const csvText = await csv.text();
  check(csv.status === 200 && (csv.headers.get("content-type") || "").includes("text/csv") && csvText.includes(created.body.data.reference), "CSV export contains the enquiry");

  // MFA enrolment and MFA login
  const begin = await a.json("/api/admin/account/mfa", { method: "POST", body: { action: "begin" } });
  check(begin.status === 200 && begin.body.data.secret, "MFA setup started");
  const secret = begin.body.data.secret;
  check((await a.json("/api/admin/account/mfa", { method: "POST", body: { action: "confirm", code: "000000" } })).status === 400, "wrong MFA code rejected");
  check((await a.json("/api/admin/account/mfa", { method: "POST", body: { action: "confirm", code: totp(secret) } })).status === 200, "MFA enabled");
  check((await a.json("/api/admin/auth/logout", { method: "POST" })).status === 200, "logout");
  check((await a.req("/admin")).status === 307, "signed out: /admin redirects");

  // A code may be used only once; wait for the next 30-second step before signing in.
  await new Promise((r) => setTimeout(r, 30_000 - (Date.now() % 30_000) + 500));
  const b = new Client();
  const l2 = await b.json("/api/admin/auth/login", { method: "POST", body: { email, password } });
  check(l2.status === 200 && l2.body.data.mfaRequired === true, "login now requires MFA");
  const pending = await b.req("/admin");
  check(pending.status === 307 && (pending.headers.get("location") || "").includes("/admin/login/mfa"), "MFA-pending session cannot open the admin");
  check((await b.json("/api/admin/enquiries/export")).status === 401, "MFA-pending session cannot call admin APIs");
  check((await b.json("/api/admin/auth/mfa", { method: "POST", body: { code: totp(secret) } })).status === 200, "MFA code accepted");
  check((await b.req("/admin")).status === 200, "dashboard after MFA");
  check((await b.json("/api/admin/account/mfa", { method: "POST", body: { action: "disable", password, code: totp(secret) } })).status === 400, "replayed MFA code rejected");
  await new Promise((r) => setTimeout(r, 30_000 - (Date.now() % 30_000) + 500));
  check((await b.json("/api/admin/account/mfa", { method: "POST", body: { action: "disable", password, code: totp(secret) } })).status === 200, "MFA disabled again (cleanup)");
  await b.json("/api/admin/auth/logout", { method: "POST" });
} else {
  console.log("(admin checks skipped: set SMOKE_ADMIN_EMAIL and SMOKE_ADMIN_PASSWORD for a TEST account)");
}

console.log(`\nAll ${passed} smoke checks passed against ${BASE}`);
