"use client";

import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  FileText,
  FolderTree,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  Menu as MenuIcon,
  Newspaper,
  ScrollText,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export const ADMIN_NAV_ICONS = {
  dashboard: LayoutDashboard,
  reports: BarChart3,
  enquiries: Inbox,
  privacy: ShieldCheck,
  approvals: CheckCircle2,
  courses: BookOpen,
  categories: FolderTree,
  insights: Newspaper,
  pages: FileText,
  media: ImageIcon,
  navigation: MenuIcon,
  settings: Settings,
  users: Users,
  roles: UserCog,
  audit: ScrollText,
} satisfies Record<string, LucideIcon>;

export type AdminNavItem = { href: string; label: string; group: string; icon?: keyof typeof ADMIN_NAV_ICONS };

export default function AdminNav({ items }: { items: AdminNavItem[] }) {
  const pathname = usePathname();
  const groups = [...new Set(items.map((i) => i.group))];
  return (
    <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 py-4">
      {groups.map((g) => (
        <div key={g} className="mb-5">
          <p className="px-2 text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-navy-300">{g}</p>
          <ul className="mt-1 space-y-0.5">
            {items
              .filter((i) => i.group === g)
              .map((i) => {
                const active = i.href === "/admin" ? pathname === "/admin" : pathname === i.href || pathname.startsWith(`${i.href}/`);
                const Icon = i.icon ? ADMIN_NAV_ICONS[i.icon] : null;
                return (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      aria-current={active ? "page" : undefined}
                      // In the mobile drawer (<details>), close it once a destination is chosen.
                      onClick={(e) => e.currentTarget.closest("details")?.removeAttribute("open")}
                      className={cn(
                        "flex items-center gap-2.5 rounded-md border-l-2 px-2 py-1.5 text-sm transition-colors",
                        active ? "border-gold-500 bg-white/10 font-semibold text-white" : "border-transparent text-navy-100 hover:bg-white/5 hover:text-white"
                      )}
                    >
                      {Icon && <Icon aria-hidden="true" className={cn("size-4 shrink-0", active ? "text-gold-300" : "text-navy-300")} />}
                      {i.label}
                    </Link>
                  </li>
                );
              })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
