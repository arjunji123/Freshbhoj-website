"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button, IconButton } from "./Button";
import { FormField, Input, Textarea } from "./Form";
import { cn } from "./cn";

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

let lockCount = 0;
/** Open overlays, oldest first: only the topmost one reacts to Esc / Tab (a dialog over a drawer must not close both). */
const overlayStack: Array<HTMLElement | null> = [];
/** Esc to close, body scroll lock, focus trap + restore. Returns a ref for the panel. */
function useOverlay(open: boolean, onClose: () => void, dismissible = true) {
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    lockCount++;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const el = panel.current;
    const first = el?.querySelector<HTMLElement>("[data-autofocus]") ?? el?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? el)?.focus({ preventScroll: true });
    overlayStack.push(el);
    const onKey = (e: KeyboardEvent) => {
      if (overlayStack[overlayStack.length - 1] !== el) return;
      if (e.key === "Escape" && dismissible) {
        e.stopPropagation();
        closeRef.current();
      } else if (e.key === "Tab" && el) {
        const items = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((n) => n.offsetParent !== null);
        if (!items.length) return e.preventDefault();
        const a = items[0];
        const z = items[items.length - 1];
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      const at = overlayStack.lastIndexOf(el);
      if (at >= 0) overlayStack.splice(at, 1);
      if (--lockCount === 0) document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [open, dismissible]);
  return panel;
}

interface BaseProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
}

function Frame({ open, onClose, dismissible = true, backdropClass, panelClass, title, description, children, footer, headerExtra }: BaseProps & { dismissible?: boolean; backdropClass?: string; panelClass: string; headerExtra?: ReactNode }) {
  const ref = useOverlay(open, onClose, dismissible);
  const tid = useId();
  if (!open || typeof document === "undefined") return null;
  // Portal into .adm-root: escapes any transformed ancestor (fixed would otherwise be relative to it) and keeps admin fonts/tokens.
  return createPortal(
    <div className="fixed inset-0 z-[120]" role="presentation">
      <div className={cn("adm-fade absolute inset-0 bg-[#0B1A15]/45 backdrop-blur-[2px]", backdropClass)} onClick={dismissible ? onClose : undefined} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={title ? tid : undefined} tabIndex={-1} className={cn("absolute flex flex-col bg-white outline-none", panelClass)}>
        {(title || headerExtra) && (
          <div className="flex shrink-0 items-start gap-3 border-b border-[#E6ECE9] px-5 py-4">
            <div className="min-w-0 flex-1">
              {title && (
                <h2 id={tid} className="truncate text-[16px] font-bold tracking-tight text-[#0F1F1A]">
                  {title}
                </h2>
              )}
              {description && <p className="mt-0.5 text-[13px] text-[#5B6B65]">{description}</p>}
            </div>
            {headerExtra}
            {dismissible && (
              <IconButton label="Close" size="sm" onClick={onClose} className="-mr-1.5 -mt-0.5">
                <X className="h-4 w-4" />
              </IconButton>
            )}
          </div>
        )}
        <div className="adm-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
        {footer && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 empty:hidden border-t border-[#E6ECE9] bg-[#FAFCFB] px-5 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>,
    document.querySelector(".adm-root") ?? document.body,
  );
}

/** Centered dialog (bottom sheet on phones). */
export function Modal({ size = "md", ...p }: BaseProps & { size?: "sm" | "md" | "lg"; dismissible?: boolean }) {
  const w = size === "sm" ? "sm:max-w-[400px]" : size === "lg" ? "sm:max-w-[720px]" : "sm:max-w-[520px]";
  return <Frame {...p} panelClass={cn("adm-modal inset-x-0 bottom-0 max-h-[92dvh] rounded-t-2xl shadow-[0_-8px_40px_rgba(15,31,26,.18)] sm:inset-auto sm:left-1/2 sm:top-1/2 sm:max-h-[86dvh] sm:w-full sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:shadow-[0_24px_70px_rgba(15,31,26,.25)]", w)} />;
}

/** Right slide-over for entity details (full width on phones). */
export function Drawer({ width = "md", ...p }: BaseProps & { width?: "md" | "lg" | "xl"; headerExtra?: ReactNode }) {
  const w = width === "xl" ? "sm:max-w-[760px]" : width === "lg" ? "sm:max-w-[620px]" : "sm:max-w-[480px]";
  return <Frame {...p} panelClass={cn("adm-in-right inset-y-0 right-0 w-full shadow-[-12px_0_50px_rgba(15,31,26,.18)]", w)} />;
}

/** Bottom sheet (used by FilterBar on mobile). */
export function BottomSheet(p: BaseProps) {
  return <Frame {...p} panelClass="adm-in-up inset-x-0 bottom-0 max-h-[88dvh] rounded-t-2xl shadow-[0_-8px_40px_rgba(15,31,26,.18)]" />;
}

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  /** Called with the optional reason. May return a promise; the dialog shows loading and closes on success. */
  onConfirm: (reason?: string) => void | Promise<unknown>;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  /** Destructive guard: the user must type this exactly to enable the confirm button. */
  requirePhrase?: string;
  /** Show a reason textarea. `true` = optional, `"required"` = must be non-empty. */
  reason?: boolean | "required";
  reasonLabel?: string;
  /** Minimum trimmed length of a required reason (default 1). */
  reasonMinLength?: number;
  loading?: boolean;
}

export function ConfirmDialog(props: ConfirmDialogProps) {
  // Remount the body per open so typed phrase / reason never leak between uses.
  return props.open ? <ConfirmBody {...props} /> : null;
}

function ConfirmBody({ open, onClose, onConfirm, title, description, confirmLabel = "Confirm", cancelLabel = "Cancel", tone = "default", requirePhrase, reason, reasonLabel = "Reason", reasonMinLength = 1, loading }: ConfirmDialogProps) {
  const [phrase, setPhrase] = useState("");
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  const isBusy = busy || !!loading;
  const phraseOk = !requirePhrase || phrase.trim() === requirePhrase;
  const reasonOk = reason !== "required" || why.trim().length >= reasonMinLength;

  const go = async () => {
    if (!phraseOk || !reasonOk || isBusy) return;
    setBusy(true);
    try {
      await onConfirm(reason ? why.trim() || undefined : undefined);
      onClose();
    } catch {
      /* the mutation already toasted; keep the dialog open */
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={isBusy ? () => {} : onClose}
      size="sm"
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            {cancelLabel}
          </Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={go} loading={isBusy} disabled={!phraseOk || !reasonOk}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {description && <div className="text-[13.5px] leading-relaxed text-[#3D4D47]">{description}</div>}
        {reason && (
          <FormField label={reasonLabel} required={reason === "required"} hint={reason === "required" && reasonMinLength > 1 ? `At least ${reasonMinLength} characters.` : undefined}>
            {({ id }) => <Textarea id={id} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Add a short note for the audit log" maxLength={500} data-autofocus />}
          </FormField>
        )}
        {requirePhrase && (
          <FormField label={`Type "${requirePhrase}" to confirm`}>
            {({ id }) => (
              <Input
                id={id}
                value={phrase}
                onChange={(e) => setPhrase(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void go()}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder={requirePhrase}
                data-autofocus={!reason || undefined}
              />
            )}
          </FormField>
        )}
      </div>
    </Modal>
  );
}
