import { ChevronDown, Menu as MenuIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import AdminNav, { type AdminNavItem } from "@/components/admin/AdminNav";
import LogoutButton from "@/components/admin/LogoutButton";
import { hasPermission, type Permission } from "@/lib/auth/permissions";
import type { AdminSession } from "@/lib/auth/session";

const NAV: (AdminNavItem & { perm?: Permission | Permission[] })[] = [
  { href: "/admin", label: "Dashboard", icon: "dashboard", group: "Overview", perm: "dashboard.view" },
  { href: "/admin/reports", label: "Reports", icon: "reports", group: "Overview", perm: "reports.view" },
  { href: "/admin/enquiries", label: "Enquiries", icon: "enquiries", group: "Leads", perm: ["enquiries.view_all", "enquiries.view_assigned"] },
  { href: "/admin/privacy-requests", label: "Privacy requests", icon: "privacy", group: "Leads", perm: "privacy.manage" },
  { href: "/admin/reviews", label: "Approvals", icon: "approvals", group: "Content", perm: ["content.approve", "content.publish"] },
  { href: "/admin/courses", label: "Courses", icon: "courses", group: "Content", perm: "content.view" },
  { href: "/admin/categories", label: "Categories", icon: "categories", group: "Content", perm: ["categories.manage", "content.view"] },
  { href: "/admin/articles", label: "Insights", icon: "insights", group: "Content", perm: "content.view" },
  { href: "/admin/pages", label: "Pages", icon: "pages", group: "Content", perm: "content.view" },
  { href: "/admin/media", label: "Media", icon: "media", group: "Content", perm: "media.manage" },
  { href: "/admin/navigation", label: "Navigation", icon: "navigation", group: "Site", perm: "navigation.manage" },
  { href: "/admin/settings", label: "Settings", icon: "settings", group: "Site", perm: ["settings.content", "settings.manage"] },
  { href: "/admin/users", label: "Administrators", icon: "users", group: "Security", perm: "users.manage" },
  { href: "/admin/roles", label: "Roles & permissions", icon: "roles", group: "Security", perm: "roles.manage" },
  { href: "/admin/audit", label: "Audit & security logs", icon: "audit", group: "Security", perm: "audit.view" },
];

export default function AdminShell({ session, children }: { session: AdminSession; children: ReactNode }) {
  const items = NAV.filter((n) => !n.perm || hasPermission(session.permissions, n.perm)).map(({ href, label, group, icon }) => ({ href, label, group, icon }));
  return (
    <div className="flex min-h-screen bg-slate-100">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <aside className="hidden w-64 shrink-0 flex-col bg-navy-900 text-navy-100 lg:flex">
        <div className="border-b border-white/10 px-5 py-5">
          <Link href="/admin" className="block font-display text-lg font-extrabold tracking-[0.08em] text-white">
            RULINGMIND
          </Link>
          <p className="mt-1 text-xs font-semibold uppercase tracking-[0.25em] text-gold-300">Skills admin</p>
        </div>
        <AdminNav items={items} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <details className="relative lg:hidden">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50">
              <MenuIcon aria-hidden="true" className="size-4" />
              Menu
            </summary>
            <div className="absolute left-0 z-40 mt-2 max-h-[80vh] w-72 overflow-y-auto rounded-md bg-navy-900 py-2 shadow-xl">
              <AdminNav items={items} />
            </div>
          </details>
          <p className="hidden text-sm text-slate-500 lg:block">
            <Link href="/" className="hover:underline" target="_blank">
              View website ↗
            </Link>
          </p>
          <details className="relative">
            <summary className="flex cursor-pointer list-none items-center gap-3 rounded-md px-2 py-1 hover:bg-slate-50">
              <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-navy-900 text-sm font-semibold text-gold-300">
                {session.user.name.trim().charAt(0).toUpperCase() || "A"}
              </span>
              <span className="hidden text-right text-sm sm:block">
                <span className="block font-semibold text-slate-900">{session.user.name}</span>
                <span className="block text-xs capitalize text-slate-500">{session.roles.map((r) => r.replace(/_/g, " ")).join(", ") || "No role"}</span>
              </span>
              <ChevronDown aria-hidden="true" className="size-4 text-slate-500" />
              <span className="sr-only">Account menu</span>
            </summary>
            <div className="absolute right-0 z-40 mt-2 w-56 rounded-md border border-slate-200 bg-white p-2 shadow-lg">
              <p className="px-2 py-1 text-xs text-slate-500 sm:hidden">{session.user.name}</p>
              <Link href="/admin/account" className="block rounded px-2 py-1.5 text-sm text-slate-800 hover:bg-slate-100">
                My account &amp; MFA
              </Link>
              <Link href="/" target="_blank" className="block rounded px-2 py-1.5 text-sm text-slate-800 hover:bg-slate-100 lg:hidden">
                View website ↗
              </Link>
              <div className="mt-1 border-t border-slate-100 pt-2">
                <LogoutButton />
              </div>
            </div>
          </details>
        </header>
        {!session.user.mfaEnabled && session.roles.includes("super_admin") && (
          <div className="border-b border-amber-300 bg-amber-50 px-6 py-2 text-sm text-amber-950" role="note">
            Multi-factor authentication is not enabled on this privileged account.{" "}
            <Link href="/admin/account" className="font-semibold underline">
              Enable MFA
            </Link>
          </div>
        )}
        <main id="admin-main" className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
