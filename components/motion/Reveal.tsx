"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/utils";

type RevealTag = "div" | "li" | "section" | "article" | "aside" | "ol" | "ul";
type Variant = "up" | "left" | "right" | "zoom";

const DELAYS = ["", "delay-75", "delay-150", "delay-225", "delay-300", "delay-375", "delay-450"] as const;

interface RevealProps {
  as?: RevealTag;
  variant?: Variant;
  /** Stagger step (0–6), 75 ms each. */
  delay?: number;
  className?: string;
  id?: string;
  children: ReactNode;
  "aria-labelledby"?: string;
  "aria-label"?: string;
}

/**
 * Fades and slides its content in when scrolled into view.
 * - Content is rendered visible on the server, so it works without JS.
 * - Elements already on screen at load are never hidden (no flicker, no LCP cost).
 * - Respects prefers-reduced-motion. Uses classes only (strict style CSP).
 */
export default function Reveal({ as = "div", variant = "up", delay = 0, className, children, ...rest }: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  // One element type for typing purposes; the actual tag comes from `as`.
  const Tag = as as "div";

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92 && rect.bottom > 0) return;

    el.classList.add("reveal-pending");
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.classList.remove("reveal-pending");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.1 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      el.classList.remove("reveal-pending");
    };
  }, []);

  return (
    <Tag
      ref={ref as RefObject<HTMLDivElement>}
      className={cn("reveal", variant !== "up" && `reveal-${variant}`, DELAYS[Math.max(0, Math.min(6, delay))], className)}
      {...rest}
    >
      {children}
    </Tag>
  );
}
