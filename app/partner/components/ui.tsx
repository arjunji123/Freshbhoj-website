"use client";

import { cloneElement, isValidElement, useId } from "react";
import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import Link from "next/link";
import { ArrowLeft, Inbox, X } from "lucide-react";

export const GRADIENT_TEXT = {
  background: "linear-gradient(169.21deg, #34C98A 9%, #12865F 77%, #0C4A38 100%)",
  WebkitBackgroundClip: "text" as const,
  WebkitTextFillColor: "transparent" as const,
  backgroundClip: "text" as const,
};

export const GRADIENT_BG = {
  background: "linear-gradient(169.21deg, #34C98A 9%, #12865F 77%, #0C4A38 100%)",
};

const FIELD_LABEL = "block text-sm font-bold text-slate-700 mb-2";
const FIELD_ERROR = "mt-1.5 text-xs font-semibold text-red-600";

export function Field({
  label,
  error,
  children,
}: {
  label?: string;
  error?: string | null;
  children: ReactNode;
}) {
  const autoId = useId();
  // Associate the label with the control when the field's child is a single input/textarea/select.
  const isControl = isValidElement<{ id?: string }>(children) && (children.type === TextInput || children.type === TextArea || children.type === Select);
  const controlId = isControl ? ((children as React.ReactElement<{ id?: string }>).props.id ?? autoId) : undefined;
  return (
    <div>
      {label ? (
        <label htmlFor={controlId} className={FIELD_LABEL}>
          {label}
        </label>
      ) : null}
      {isControl ? cloneElement(children as React.ReactElement<{ id?: string }>, { id: controlId }) : children}
      {error ? <p className={FIELD_ERROR}>{error}</p> : null}
    </div>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-xl px-4 py-3 text-sm font-medium text-slate-900 input-gradient-focus placeholder:text-slate-400 disabled:opacity-50 disabled:cursor-not-allowed ${props.className ?? ""}`}
    />
  );
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`w-full rounded-xl px-4 py-3 text-sm font-medium text-slate-900 input-gradient-focus placeholder:text-slate-400 resize-none disabled:opacity-50 ${props.className ?? ""}`}
    />
  );
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`w-full rounded-xl px-4 py-3 text-sm font-medium text-slate-900 input-gradient-focus disabled:opacity-50 ${props.className ?? ""}`}
    />
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  loading?: boolean;
}

export function Button({ variant = "primary", loading, disabled, className, children, ...rest }: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:pointer-events-none";

  const variantClass = {
    primary: "text-white shadow-[0_10px_25px_-8px_rgba(18, 134, 95,0.5)] hover:scale-[1.02]",
    secondary: "bg-slate-900 text-white hover:bg-slate-800",
    outline: "border-2 border-[#12865F]/20 text-[#12865F] hover:bg-[#12865F]/5",
    ghost: "text-slate-600 hover:bg-slate-100",
    danger: "bg-red-50 text-red-600 hover:bg-red-100",
  }[variant];

  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={`${base} ${variantClass} ${className ?? ""}`}
      style={variant === "primary" ? GRADIENT_BG : undefined}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}

export function Spinner({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={`${className} animate-spin`} viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  );
}

export function Card({
  children,
  className = "",
  ...rest
}: { children: ReactNode; className?: string } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...rest}
      className={`bg-white rounded-3xl border border-slate-100 shadow-[0_4px_20px_-8px_rgba(0,0,0,0.06)] p-6 lg:p-8 ${className}`}
    >
      {children}
    </div>
  );
}

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "success" | "warning" | "danger" | "brand";
  children: ReactNode;
}) {
  const toneClass = {
    neutral: "bg-slate-100 text-slate-600",
    success: "bg-emerald-50 text-emerald-700",
    warning: "bg-amber-50 text-amber-700",
    danger: "bg-red-50 text-red-700",
    brand: "bg-[#12865F]/10 text-[#12865F]",
  }[tone];

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${toneClass}`}>
      {children}
    </span>
  );
}

/**
 * Segmented-control filter tabs — a gray track with a floating white active
 * pill. The single shared treatment for "a row of mutually-exclusive filter
 * tabs", consolidated from what used to be three different visual styles
 * (this one, plus solid chips and gradient chips) scattered across pages.
 */
export function TabBar<T extends string>({
  tabs,
  activeKey,
  onChange,
  className = "",
}: {
  tabs: { key: T; label: string; count?: number }[];
  activeKey: T;
  onChange: (key: T) => void;
  className?: string;
}) {
  return (
    <div className={`flex gap-2 bg-slate-100 p-1 rounded-2xl w-fit flex-wrap ${className}`}>
      {tabs.map(({ key, label, count }) => (
        <button
          key={key}
          onClick={() => onChange(key)}
          className={`inline-flex items-center px-5 py-2 rounded-xl text-sm font-bold transition-colors ${
            activeKey === key ? "bg-white text-[#12865F] shadow-sm" : "text-slate-500"
          }`}
        >
          {label}
          {count ? (
            <span className="ml-1.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold bg-[#12865F]/10 text-[#12865F]">
              {count}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

/**
 * The on-brand toggle switch (teal knob on a white/black-25 track by default; `tone="light"` for white surfaces) —
 * standardized from what used to be three different color schemes (this one,
 * plus green/red "traffic light" variants) for the same on/off concept.
 * `onLabel`/`offLabel` render inside the same clickable control, matching
 * Dashboard's original structure; pass pill chrome (background, padding,
 * rounding) via `className`.
 */
export function Toggle({
  checked,
  onChange,
  onLabel,
  offLabel,
  disabled,
  className = "",
  tone = "onBrand",
}: {
  checked: boolean;
  onChange?: () => void;
  onLabel?: string;
  offLabel?: string;
  disabled?: boolean;
  className?: string;
  /** "onBrand" = white track for use on the teal gradient; "light" = teal track for use on white/light surfaces. */
  tone?: "onBrand" | "light";
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      disabled={disabled}
      className={`flex items-center gap-3 transition-colors disabled:opacity-60 ${className}`}
    >
      {onLabel || offLabel ? <span className="text-sm font-bold">{checked ? onLabel : offLabel}</span> : null}
      <span
        className={`relative w-11 h-6 shrink-0 rounded-full transition-colors ${
          tone === "light" ? (checked ? "bg-[#12865F]" : "bg-slate-300") : checked ? "bg-white" : "bg-black/25"
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 w-5 h-5 rounded-full shadow-sm transition-transform ${
            tone === "light"
              ? checked ? "translate-x-5 bg-white" : "translate-x-0 bg-white"
              : checked ? "translate-x-5 bg-[#12865F]" : "translate-x-0 bg-white/90"
          }`}
        />
      </span>
    </button>
  );
}

export function OptionCard({
  icon,
  label,
  selected,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 px-4 py-5 text-center transition-all duration-200 active:scale-95 ${
        selected
          ? "border-transparent text-white shadow-[0_10px_25px_-8px_rgba(18, 134, 95,0.5)]"
          : "border-slate-100 text-slate-600 hover:border-[#12865F]/20 hover:bg-[#12865F]/5"
      }`}
      style={selected ? GRADIENT_BG : undefined}
    >
      <span className={`[&>svg]:w-6 [&>svg]:h-6 ${selected ? "text-white" : "text-[#12865F]"}`}>{icon}</span>
      <span className="text-sm font-bold">{label}</span>
    </button>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6">
      <div className="w-12 h-12 mb-4 text-slate-300 [&>svg]:w-full [&>svg]:h-full [&>svg]:stroke-[1.5]">{icon ?? <Inbox />}</div>
      <h3 className="text-lg font-extrabold text-slate-900 mb-2">{title}</h3>
      {description ? <p className="text-sm text-slate-500 max-w-sm mb-6">{description}</p> : null}
      {action}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  isLoading,
  extra,
  destructive,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  isLoading?: boolean;
  /** Optional content between the description and the buttons — e.g. an inline error with a follow-up link. */
  extra?: ReactNode;
  /** Red confirm button for irreversible actions (delete, remove, cancel). */
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-6" onClick={isLoading ? undefined : onCancel}>
      <div
        className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-extrabold text-slate-900 mb-2">{title}</h3>
        {description ? <p className={`text-sm text-slate-500 ${extra ? "mb-3" : "mb-6"}`}>{description}</p> : <div className="mb-4" />}
        {extra ? <div className="mb-6">{extra}</div> : null}
        <div className="flex gap-3">
          <Button variant="ghost" className="flex-1 justify-center bg-slate-100" onClick={onCancel} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            className={`flex-1 justify-center ${destructive ? "!bg-none !bg-red-600 hover:!bg-red-700 !text-white" : ""}`}
            onClick={onConfirm}
            loading={isLoading}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Bottom-anchored on mobile (slides up from the bottom edge, rounded top
 * corners only), centered/modal-style from `sm:` up — same backdrop +
 * click-outside-to-close + `stopPropagation` on the panel as `ConfirmDialog`.
 */
export function BottomSheet({
  isOpen,
  onClose,
  title,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/40 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[85vh] sm:max-h-[85vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl animate-[sheet-in_0.2s_ease-out]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          {title ? <h3 className="text-lg font-extrabold text-slate-900">{title}</h3> : <span />}
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 shrink-0 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center transition-colors"
          >
            <X size={15} />
          </button>
        </div>
        {children}
      </div>
      <style jsx>{`
        @keyframes sheet-in {
          from {
            opacity: 0;
            transform: translateY(16px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}

/** Renders a `<Link>` when `href` is given, or a `<button>` when `onClick` is given instead. */
export function BackLink(
  props: { label?: string } & ({ href: string; onClick?: undefined } | { href?: undefined; onClick: () => void }),
) {
  const { label = "Back" } = props;
  const className = "inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-[#12865F] transition-colors mb-4";
  const content = (
    <>
      <ArrowLeft size={15} strokeWidth={2.4} />
      {label}
    </>
  );

  if (props.href) {
    return (
      <Link href={props.href} className={className}>
        {content}
      </Link>
    );
  }

  return (
    <button type="button" onClick={props.onClick} className={className}>
      {content}
    </button>
  );
}

const FOOD_TYPE_COLOR: Record<"VEG" | "EGG" | "NON_VEG" | "VEGAN", { border: string; dot: string }> = {
  VEG: { border: "border-emerald-600", dot: "bg-emerald-600" },
  VEGAN: { border: "border-emerald-600", dot: "bg-emerald-600" },
  EGG: { border: "border-amber-500", dot: "bg-amber-500" },
  NON_VEG: { border: "border-red-600", dot: "bg-red-600" },
};

/** The small square-with-dot indicator used on FSSAI labels — green for veg/vegan, amber for egg, red for non-veg. */
export function FoodTypeDot({ foodType, className = "" }: { foodType: "VEG" | "EGG" | "NON_VEG" | "VEGAN"; className?: string }) {
  const { border, dot } = FOOD_TYPE_COLOR[foodType];
  return (
    <span
      title={foodType.replace("_", " ")}
      className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] border-2 shrink-0 ${border} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
    </span>
  );
}

/** A labeled `<input type="range">` with min/max captions below it — promoted from the one-off slider in onboarding's LocationForm. */
export function RangeSlider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  minLabel,
  maxLabel,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  minLabel?: string;
  maxLabel?: string;
}) {
  return (
    <Field label={label}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#12865F]"
      />
      <div className="flex justify-between text-[10px] font-semibold text-slate-400 mt-1">
        <span>{minLabel ?? min}</span>
        <span>{maxLabel ?? max}</span>
      </div>
    </Field>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 mb-8">
      <div className="min-w-[14rem] flex-1">
        <h1 className="text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight">
          {title}
        </h1>
        {subtitle ? <p className="text-sm text-slate-500 mt-1">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** "Hide like count" option for reels/stories — viewers never see the number; the kitchen still does. */
export function HideLikeCountOption({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex items-start gap-3 cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 w-4 h-4 accent-[#12865F]"
      />
      <span>
        <span className="block text-sm font-bold text-slate-700">Hide like count</span>
        <span className="block text-xs font-medium text-slate-400">Viewers will not see the number of likes. You still will.</span>
      </span>
    </label>
  );
}
