"use client";

import { ChevronDown, ExternalLink, Menu, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Logo from "@/components/Logo";
import Button from "@/components/ui/Button";
import LinkPendingIndicator from "@/components/ui/LinkPendingIndicator";
import { useScroll } from "@/hooks/useScroll";
import { LEARNER_LOGIN_PATH } from "@/lib/content/links";
import { cn } from "@/lib/utils";
import type { NavLink } from "@/types";

interface NavbarProps {
  /** Header button text (Settings → Header and footer). */
  loginLabel?: string;
  navigation: NavLink[];
}

const pathOf = (href: string) => href.split(/[?#]/)[0] || "/";
const isExternal = (href: string) => /^https?:\/\//.test(href);

function isActive(pathname: string, href: string) {
  if (isExternal(href)) return false;
  const p = pathOf(href);
  if (p === "/") return pathname === "/";
  return pathname === p || pathname.startsWith(`${p}/`);
}

function NavAnchor({ href, className, children, ...rest }: { href: string; className?: string; children: React.ReactNode } & Omit<React.ComponentPropsWithoutRef<"a">, "href">) {
  return isExternal(href) ? (
    <a href={href} rel="noopener noreferrer" className={className} {...rest}>
      {children}
      <ExternalLink className="ml-1 inline h-3 w-3 align-baseline opacity-60" aria-label="(opens another website)" />
    </a>
  ) : (
    <Link href={href} className={cn("relative", className)} {...rest}>
      {children}
      <LinkPendingIndicator />
    </Link>
  );
}

export default function Navbar({ navigation, loginLabel = "Learner Login" }: NavbarProps) {
  const scrolled = useScroll(8);
  const pathname = usePathname();
  const reduce = useReducedMotion();
  // Menus stay open only for the path they were opened on, so they close on navigation.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const [dropdown, setDropdown] = useState<{ key: string; path: string } | null>(null);
  const openDropdown = dropdown?.path === pathname ? dropdown.key : null;
  const [hovered, setHovered] = useState<string | null>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const dropdownToggles = useRef<Record<string, HTMLButtonElement | null>>({});

  // Escape closes the mobile menu or an open dropdown and returns focus to its button.
  useEffect(() => {
    if (!open && !openDropdown) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (openDropdown) {
        const key = openDropdown;
        setDropdown(null);
        dropdownToggles.current[key]?.focus();
        return;
      }
      setOpenOn(null);
      toggleRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, openDropdown]);

  const activeKey = navigation.find((l) => isActive(pathname, l.href) || l.children?.some((c) => isActive(pathname, c.href)))?.label ?? null;
  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 420, damping: 34 };

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b transition-[background-color,box-shadow,border-color] duration-300",
        scrolled ? "border-slate-200/80 bg-white/85 shadow-[0_8px_30px_rgb(16_38_77/0.08)] backdrop-blur-lg" : "border-transparent bg-white"
      )}
    >
      <div className="h-1 bg-gradient-to-r from-navy-900 via-azure-600 to-navy-900" aria-hidden="true" />
      <nav aria-label="Main" className="container-page flex h-18 items-center justify-between gap-6">
        <Logo />

        <ul className="hidden items-center gap-0.5 xl:flex" onMouseLeave={() => setHovered(null)}>
          {navigation.map((link) => {
            const active = link.label === activeKey;
            const hasChildren = !!link.children?.length;
            const isOpen = openDropdown === link.label;
            const menuId = `nav-sub-${link.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
            return (
              <li
                key={link.label}
                className="relative flex items-center"
                onMouseEnter={() => hasChildren && setDropdown({ key: link.label, path: pathname })}
                onMouseLeave={() => hasChildren && isOpen && setDropdown(null)}
                onBlur={(e) => {
                  if (hasChildren && isOpen && !e.currentTarget.contains(e.relatedTarget as Node | null)) setDropdown(null);
                }}
              >
                <NavAnchor
                  href={link.href}
                  aria-current={isActive(pathname, link.href) ? "page" : undefined}
                  onMouseEnter={() => setHovered(link.label)}
                  onFocus={() => setHovered(link.label)}
                  onBlur={() => setHovered(null)}
                  className={cn(
                    "relative z-10 block rounded-lg py-2 text-sm font-medium transition-colors duration-200",
                    hasChildren ? "pl-3 pr-1" : "px-3",
                    active ? "text-navy-900" : "text-slate-600 hover:text-navy-900"
                  )}
                >
                  {link.label}
                </NavAnchor>
                {hasChildren && (
                  <button
                    ref={(el) => {
                      dropdownToggles.current[link.label] = el;
                    }}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={menuId}
                    aria-label={`${link.label} submenu`}
                    onClick={() => setDropdown(isOpen ? null : { key: link.label, path: pathname })}
                    className="relative z-10 mr-1 inline-flex h-8 w-6 items-center justify-center rounded-md text-slate-500 hover:text-navy-900"
                  >
                    <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", isOpen && "rotate-180")} aria-hidden="true" />
                  </button>
                )}
                {/* Sliding hover pill and active underline (client-only interaction) */}
                {hovered === link.label && <motion.span layoutId="nav-pill" transition={spring} className="absolute inset-0 rounded-lg bg-navy-50" aria-hidden="true" />}
                {active && <span className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-gold-500" aria-hidden="true" />}
                <AnimatePresence>
                  {hasChildren && isOpen && (
                    <motion.ul
                      id={menuId}
                      key={menuId}
                      initial={reduce ? false : { opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={reduce ? undefined : { opacity: 0, y: -4, scale: 0.98 }}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute left-0 top-full z-50 mt-1 min-w-56 origin-top-left rounded-xl border border-slate-200 bg-white p-2 shadow-[0_18px_50px_rgb(16_38_77/0.16)]"
                    >
                      {link.children!.map((c) => (
                        <li key={c.href + c.label}>
                          <NavAnchor
                            href={c.href}
                            aria-current={isActive(pathname, c.href) ? "page" : undefined}
                            className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-navy-50 hover:text-navy-900 aria-[current=page]:bg-navy-50 aria-[current=page]:text-navy-900"
                          >
                            {c.label}
                          </NavAnchor>
                        </li>
                      ))}
                    </motion.ul>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-2">
          {/* Wrappers control visibility: Button's own inline-flex would override a `hidden` class. */}
          <span className="hidden sm:block">
            <Button href={LEARNER_LOGIN_PATH} external size="sm">
              {loginLabel}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </span>
          <span className="hidden min-[400px]:block sm:hidden">
            <Button href="/courses" size="sm" variant="gold">
              Explore Courses
            </Button>
          </span>
          <button
            ref={toggleRef}
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-navy-900 transition-colors hover:bg-navy-50 xl:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpenOn(open ? null : pathname)}
          >
            {open ? <X className="h-6 w-6 transition-transform duration-300" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
          </button>
        </div>
      </nav>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="mobile-menu"
            key="mobile-menu"
            initial={reduce ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduce ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="max-h-[calc(100dvh-5rem)] overflow-y-auto border-t border-slate-200 bg-white xl:hidden"
          >
            <ul className="container-page space-y-1 py-4">
              {navigation.map((link, i) => (
                <motion.li
                  key={link.label}
                  initial={reduce ? false : { opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: reduce ? 0 : 0.03 * i, duration: 0.25 }}
                >
                  <NavAnchor
                    href={link.href}
                    aria-current={isActive(pathname, link.href) ? "page" : undefined}
                    className="block rounded-lg px-3 py-3 text-base font-medium text-navy-900 hover:bg-navy-50 aria-[current=page]:bg-navy-50 aria-[current=page]:font-semibold aria-[current=page]:shadow-[inset_3px_0_0_var(--color-gold-500)]"
                  >
                    {link.label}
                  </NavAnchor>
                  {link.children?.length ? (
                    <ul className="mb-1 ml-4 border-l-2 border-gold-400/60 pl-2" aria-label={`${link.label} pages`}>
                      {link.children.map((c) => (
                        <li key={c.href + c.label}>
                          <NavAnchor
                            href={c.href}
                            aria-current={isActive(pathname, c.href) ? "page" : undefined}
                            className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-navy-50 aria-[current=page]:bg-navy-50 aria-[current=page]:text-navy-900"
                          >
                            {c.label}
                          </NavAnchor>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </motion.li>
              ))}
              <li className="pt-3">
                <Button href={LEARNER_LOGIN_PATH} external className="w-full">
                  {loginLabel}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </li>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
