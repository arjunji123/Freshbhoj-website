"use client";

import Link from "next/link";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "./cn";
import { usePerm } from "./Can";
import type { AdminPerm } from "../../../lib/admin/permissions";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "soft" | "dangerSoft";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-[#12865F] text-white shadow-[0_1px_2px_rgba(12,74,56,.25)] hover:bg-[#0F7653] active:bg-[#0C6446]",
  secondary: "border border-[#DDE5E1] bg-white text-[#0F1F1A] shadow-[0_1px_2px_rgba(15,31,26,.04)] hover:bg-[#F6F8F7] hover:border-[#CBD6D1] active:bg-[#EEF3F1]",
  ghost: "text-[#3D4D47] hover:bg-[#EEF3F1] active:bg-[#E4ECE8]",
  soft: "bg-[#E6F6EF] text-[#0C6446] hover:bg-[#D6F0E5] active:bg-[#C6EADB]",
  danger: "bg-[#D14343] text-white shadow-[0_1px_2px_rgba(150,30,30,.25)] hover:bg-[#BC3737] active:bg-[#A82F2F]",
  dangerSoft: "bg-[#FDECEC] text-[#B42323] hover:bg-[#FADBDB] active:bg-[#F6CACA]",
};
const SIZE: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 rounded-lg px-3 text-[13px]",
  md: "h-9 gap-2 rounded-lg px-3.5 text-[13.5px]",
  lg: "h-11 gap-2 rounded-xl px-5 text-[14.5px]",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** Renders a Next <Link> styled as a button. */
  href?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
  /** Permission this control needs (`"content:write"`). Missing => hidden (or disabled with a tooltip when `permMode="disable"`). */
  perm?: AdminPerm;
  permMode?: "hide" | "disable";
}

export const buttonClass = (variant: ButtonVariant = "secondary", size: ButtonSize = "md", extra?: string) =>
  cn("inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-semibold transition-[background-color,border-color,transform,box-shadow] duration-150 active:scale-[.98] disabled:pointer-events-none disabled:opacity-50", VARIANT[variant], SIZE[size], extra);

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = "secondary", size = "md", loading, href, leftIcon, rightIcon, fullWidth, className, children, disabled: disabledProp, type = "button", perm, permMode = "hide", title, ...rest }, ref) {
  const gate = usePerm(perm);
  if (!gate.allowed && permMode === "hide") return null;
  const disabled = disabledProp || !gate.allowed;
  const cls = buttonClass(variant, size, cn(fullWidth && "w-full", className));
  const inner = (
    <>
      {loading ? <Loader2 className="adm-spin h-4 w-4" aria-hidden /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </>
  );
  if (href && !disabled) {
    return (
      <Link href={href} className={cls}>
        {inner}
      </Link>
    );
  }
  return (
    <button ref={ref} type={type} title={gate.deniedTitle ?? title} data-perm-denied={gate.allowed ? undefined : perm} disabled={disabled || loading} aria-busy={loading || undefined} className={cls} {...rest}>
      {inner}
    </button>
  );
});

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: "ghost" | "secondary";
  size?: "sm" | "md";
  perm?: AdminPerm;
  permMode?: "hide" | "disable";
}
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton({ label, variant = "ghost", size = "md", className, children, type = "button", perm, permMode = "hide", disabled, ...rest }, ref) {
  const gate = usePerm(perm);
  if (!gate.allowed && permMode === "hide") return null;
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={gate.deniedTitle ?? label}
      disabled={disabled || !gate.allowed}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg text-[#3D4D47] transition duration-150 active:scale-95 disabled:opacity-50",
        size === "sm" ? "h-8 w-8" : "h-9 w-9",
        variant === "secondary" ? "border border-[#DDE5E1] bg-white hover:bg-[#F6F8F7]" : "hover:bg-[#EEF3F1]",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});
