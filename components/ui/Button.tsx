import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import LinkPendingIndicator from "@/components/ui/LinkPendingIndicator";
import { cn } from "@/lib/utils";
import type { ButtonSize, ButtonVariant } from "@/types";

const base =
  "group/btn inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-[color,background-color,border-color,box-shadow,transform] duration-300 ease-[var(--ease-out-expo)] hover:-translate-y-0.5 active:translate-y-0 disabled:pointer-events-none disabled:opacity-60 aria-disabled:pointer-events-none aria-disabled:opacity-60";

const variants: Record<ButtonVariant, string> = {
  primary: "btn-shine bg-navy-900 text-white shadow-md shadow-navy-900/15 hover:bg-navy-800 hover:shadow-lg hover:shadow-navy-900/25",
  secondary: "bg-navy-50 text-navy-900 hover:bg-navy-100",
  outline: "border border-navy-900/80 text-navy-900 hover:bg-navy-900 hover:text-white hover:shadow-lg hover:shadow-navy-900/20",
  ghost: "text-navy-900 hover:bg-navy-50",
  gold: "btn-shine bg-gold-500 text-navy-950 shadow-md shadow-gold-700/20 hover:bg-gold-400 hover:shadow-lg hover:shadow-gold-600/30",
  "outline-light": "border border-white/50 bg-white/5 text-white backdrop-blur-sm hover:border-white hover:bg-white hover:text-navy-900",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-5 text-sm",
  lg: "h-13 px-7 text-base",
};

interface CommonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  /** Adds an arrow that slides on hover. */
  arrow?: boolean;
  children: ReactNode;
}

type NativeButtonProps = Omit<ComponentPropsWithoutRef<"button">, keyof CommonProps> & { href?: undefined };
type LinkProps = Omit<ComponentPropsWithoutRef<typeof Link>, keyof CommonProps> & { href: string; external?: boolean };

export type ButtonProps = CommonProps & (NativeButtonProps | LinkProps);

/** Renders a Next.js <Link> (or <a> for external URLs) when `href` is given, otherwise a <button>. */
export default function Button({ variant = "primary", size = "md", className, arrow = false, children: label, ...rest }: ButtonProps) {
  const classes = cn(base, variants[variant], sizes[size], className);
  const children = arrow ? (
    <>
      {label}
      <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform duration-300 group-hover/btn:translate-x-1" />
    </>
  ) : (
    label
  );

  if (typeof rest.href === "string") {
    const { external, ...linkProps } = rest as LinkProps;
    if (external || /^https?:\/\//.test(linkProps.href)) {
      const { href, ...anchorProps } = linkProps;
      return (
        <a className={classes} href={href} rel="noopener noreferrer" {...(anchorProps as ComponentPropsWithoutRef<"a">)}>
          {children}
        </a>
      );
    }
    return (
      <Link className={cn("relative", classes)} {...linkProps}>
        {children}
        <LinkPendingIndicator />
      </Link>
    );
  }

  return (
    <button type="button" className={classes} {...(rest as NativeButtonProps)}>
      {children}
    </button>
  );
}
