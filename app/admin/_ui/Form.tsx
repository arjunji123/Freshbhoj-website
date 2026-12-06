"use client";

import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "./cn";
import { usePerm } from "./Can";
import type { AdminPerm } from "../../../lib/admin/permissions";

const FIELD = "w-full rounded-lg border bg-white text-[13.5px] text-[#0F1F1A] placeholder:text-[#9AA7A1] transition-[border-color,box-shadow] duration-150 disabled:bg-[#F6F8F7] disabled:text-[#8A9791]";
const FIELD_OK = "border-[#DDE5E1] hover:border-[#C5D1CC] focus:border-[#12865F] focus:outline-none focus:ring-[3px] focus:ring-[#12865F]/15";
const FIELD_BAD = "border-[#D14343] focus:outline-none focus:ring-[3px] focus:ring-[#D14343]/15";

export interface FormFieldProps {
  label?: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  /** htmlFor target; auto-wired when you pass a render function. */
  htmlFor?: string;
  className?: string;
  children: ReactNode | ((p: { id: string; describedBy?: string; invalid: boolean }) => ReactNode);
}

/** Label + control + hint/error. Pass a render function to get the generated id/aria wiring. */
export function FormField({ label, hint, error, required, htmlFor, className, children }: FormFieldProps) {
  const auto = useId();
  const id = htmlFor ?? auto;
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <label htmlFor={id} className="text-[13px] font-semibold text-[#2B3A35]">
          {label}
          {required && <span className="ml-0.5 text-[#D14343]">*</span>}
        </label>
      )}
      {typeof children === "function" ? children({ id, describedBy, invalid: !!error }) : children}
      {error ? (
        <p id={`${id}-err`} role="alert" className="text-[12.5px] text-[#C43030]">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[12.5px] text-[#6B7A74]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  leftIcon?: ReactNode;
  rightSlot?: ReactNode;
}
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ invalid, leftIcon, rightSlot, className, ...rest }, ref) {
  if (!leftIcon && !rightSlot) return <input ref={ref} aria-invalid={invalid || undefined} className={cn(FIELD, invalid ? FIELD_BAD : FIELD_OK, "h-9 px-3", className)} {...rest} />;
  return (
    <div className="relative">
      {leftIcon && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8A9791] [&>svg]:h-4 [&>svg]:w-4">{leftIcon}</span>}
      <input ref={ref} aria-invalid={invalid || undefined} className={cn(FIELD, invalid ? FIELD_BAD : FIELD_OK, "h-9", leftIcon ? "pl-9" : "pl-3", rightSlot ? "pr-10" : "pr-3", className)} {...rest} />
      {rightSlot && <span className="absolute right-1.5 top-1/2 -translate-y-1/2">{rightSlot}</span>}
    </div>
  );
});

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
  options?: Array<{ value: string; label: string; disabled?: boolean }>;
  placeholder?: string;
}
/** Native select (best mobile UX). Pass `options` or <option> children. */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select({ invalid, options, placeholder, className, children, ...rest }, ref) {
  return (
    <div className="relative">
      <select ref={ref} aria-invalid={invalid || undefined} className={cn(FIELD, invalid ? FIELD_BAD : FIELD_OK, "h-9 cursor-pointer appearance-none pl-3 pr-9", className)} {...rest}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options?.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A9791]" aria-hidden />
    </div>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ invalid, className, rows = 3, ...rest }, ref) {
  return <textarea ref={ref} rows={rows} aria-invalid={invalid || undefined} className={cn(FIELD, invalid ? FIELD_BAD : FIELD_OK, "resize-y px-3 py-2 leading-relaxed", className)} {...rest} />;
});

export interface SwitchProps {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  id?: string;
  /** Accessible name when there is no visible label/description. */
  ariaLabel?: string;
  /** Permission needed to flip it; without it the switch stays visible but is disabled with a tooltip. */
  perm?: AdminPerm;
}
export function Switch({ checked, onChange, label, description, disabled: disabledProp, id, ariaLabel, perm }: SwitchProps) {
  const gate = usePerm(perm);
  const disabled = disabledProp || !gate.allowed;
  const auto = useId();
  const sid = id ?? auto;
  return (
    <div className="flex items-start gap-3">
      <button
        id={sid}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={!label && !description ? ariaLabel : undefined}
        disabled={disabled}
        title={gate.deniedTitle}
        data-perm-denied={gate.allowed ? undefined : perm}
        onClick={() => onChange(!checked)}
        className={cn("relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-50", checked ? "bg-[#12865F]" : "bg-[#CFD9D5]")}
      >
        <span className={cn("absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform duration-200", checked && "translate-x-4")} />
      </button>
      {(label || description) && (
        <label htmlFor={sid} className="min-w-0 cursor-pointer">
          {label && <span className="block text-[13.5px] font-semibold text-[#2B3A35]">{label}</span>}
          {description && <span className="block text-[12.5px] text-[#6B7A74]">{description}</span>}
        </label>
      )}
    </div>
  );
}

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (v: boolean) => void;
  label?: string;
}
export function Checkbox({ checked, indeterminate, onChange, label, className, ...rest }: CheckboxProps) {
  return (
    <label className={cn("relative inline-flex cursor-pointer items-center gap-2", className)}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" {...rest} />
      <span className="grid h-[18px] w-[18px] place-items-center rounded-[5px] border border-[#C5D1CC] bg-white text-white transition peer-checked:border-[#12865F] peer-checked:bg-[#12865F] peer-focus-visible:ring-2 peer-focus-visible:ring-[#12865F]/40 peer-focus-visible:ring-offset-1" style={indeterminate ? { background: "#12865F", borderColor: "#12865F" } : undefined}>
        {indeterminate ? <span className="h-0.5 w-2 rounded bg-white" /> : checked ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
      </span>
      {label && <span className="text-[13.5px] text-[#2B3A35]">{label}</span>}
    </label>
  );
}
