"use client";

import { createPortal } from "react-dom";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import { Button, IconButton } from "./Button";
import { cn } from "./cn";
import { useAdminAuth } from "../../../lib/admin/AdminAuthProvider";
import type { AdminPerm } from "../../../lib/admin/permissions";

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  onClick?: () => void;
  href?: string;
  tone?: "default" | "danger";
  disabled?: boolean;
  hidden?: boolean;
  /** Permission needed (`"kitchens:write"`). Items the role cannot use are removed; a menu with nothing left renders no trigger at all. */
  perm?: AdminPerm;
  /** Renders a divider above this item. */
  separator?: boolean;
}

/** Fixed-position popover (never clipped by scroll containers). Closes on outside click, Esc, scroll and resize. */
export function Popover({ trigger, children, align = "end", width, label }: { trigger: (p: { open: boolean; toggle: () => void; ref: React.RefObject<HTMLButtonElement | null>; props: Record<string, unknown> }) => ReactNode; children: (close: () => void) => ReactNode; align?: "start" | "end"; width?: number; label?: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);

  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const w = width ?? 200;
    const left = Math.min(Math.max(8, align === "end" ? r.right - w : r.left), window.innerWidth - w - 8);
    const up = window.innerHeight - r.bottom < 240 && r.top > 240;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPos({ top: up ? r.top - 6 : r.bottom + 6, left, up });
  }, [open, align, width]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !btn.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    const off = () => setOpen(false);
    // Scrolling the page moves the trigger away, so close; scrolling INSIDE a long menu must not.
    const onScroll = (e: Event) => {
      if (!panel.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", off);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", off);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  useEffect(() => {
    if (open && pos) panel.current?.querySelector<HTMLElement>('[role="menuitem"],input,button')?.focus({ preventScroll: true });
  }, [open, pos]);

  const onPanelKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = Array.from(panel.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? []);
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement as HTMLElement);
    items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
  };

  return (
    <>
      {trigger({ open, toggle: () => setOpen((o) => !o), ref: btn, props: { "aria-haspopup": "menu", "aria-expanded": open } })}
      {open &&
        createPortal(
        <div
          ref={panel}
          role="menu"
          aria-label={label}
          onKeyDown={onPanelKey}
          className="adm-pop fixed z-[130] max-h-[70dvh] overflow-auto rounded-xl border border-[#E6ECE9] bg-white p-1.5 shadow-[0_12px_40px_rgba(15,31,26,.16)]"
          style={{ top: pos?.top ?? -999, left: pos?.left ?? -999, width, minWidth: width ?? 180, transform: pos?.up ? "translateY(-100%)" : undefined, visibility: pos ? "visible" : "hidden" }}
        >
          {children(close)}
        </div>,
          document.querySelector(".adm-root") ?? document.body,
        )}
    </>
  );
}

/** Items the role may use. A leading `separator` is dropped so a trimmed menu never starts with a divider. */
export function usableItems(items: MenuItem[], can: (p?: AdminPerm) => boolean): MenuItem[] {
  const out = items.filter((i) => !i.hidden && (!i.perm || can(i.perm)));
  if (out[0]?.separator) out[0] = { ...out[0], separator: false };
  return out;
}

export function MenuList({ items, close }: { items: MenuItem[]; close: () => void }) {
  const { can } = useAdminAuth();
  return (
    <>
      {usableItems(items, can)
        .map((it, idx) => {
          const cls = cn("flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] font-medium transition-colors disabled:opacity-45 [&>svg]:h-4 [&>svg]:w-4", it.tone === "danger" ? "text-[#B42323] hover:bg-[#FDECEC]" : "text-[#2B3A35] hover:bg-[#F1F5F3]");
          return (
            <div key={idx}>
              {it.separator && <div className="my-1 h-px bg-[#EEF2F0]" />}
              {it.href ? (
                <a role="menuitem" href={it.href} className={cls} onClick={close}>
                  {it.icon}
                  {it.label}
                </a>
              ) : (
                <button
                  role="menuitem"
                  type="button"
                  disabled={it.disabled}
                  className={cls}
                  onClick={() => {
                    close();
                    it.onClick?.();
                  }}
                >
                  {it.icon}
                  {it.label}
                </button>
              )}
            </div>
          );
        })}
    </>
  );
}

/** "⋯" button with a menu of actions. */
export function ActionMenu({ items, label = "Actions", align = "end", trigger }: { items: MenuItem[]; label?: string; align?: "start" | "end"; trigger?: ReactNode }) {
  const { can } = useAdminAuth();
  if (!usableItems(items, can).length) return null;
  return (
    <Popover
      label={label}
      align={align}
      trigger={({ toggle, ref, props }) => (
        <IconButton ref={ref} label={label} size="sm" onClick={(e) => { e.stopPropagation(); toggle(); }} {...props}>
          {trigger ?? <MoreHorizontal className="h-4 w-4" />}
        </IconButton>
      )}
    >
      {(close) => <MenuList items={items} close={close} />}
    </Popover>
  );
}

/** "Actions ▾" dropdown button used in drawer headers. Renders NOTHING when the role may use none of the items. */
export function ActionsPopover({ items, label = "Actions", width = 230 }: { items: MenuItem[]; label?: string; width?: number }) {
  const { can } = useAdminAuth();
  if (!usableItems(items, can).length) return null;
  return (
    <Popover
      label={label}
      width={width}
      trigger={({ toggle, ref, props }) => (
        <Button ref={ref} size="sm" variant="secondary" onClick={toggle} rightIcon={<MoreHorizontal className="h-4 w-4" />} {...props}>
          Actions
        </Button>
      )}
    >
      {(close) => <MenuList close={close} items={items} />}
    </Popover>
  );
}
