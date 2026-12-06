"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "./cn";

type ToastKind = "success" | "error" | "info";
interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
  description?: string;
}
interface ToastApi {
  show: (t: { kind?: ToastKind; message: string; description?: string; duration?: number }) => void;
  success: (message: string, description?: string) => void;
  error: (message: string, description?: string) => void;
  info: (message: string, description?: string) => void;
}

const Ctx = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const v = useContext(Ctx);
  if (!v) throw new Error("useToast must be used inside <ToastProvider>");
  return v;
}

const ICON = { success: CheckCircle2, error: AlertCircle, info: Info } as const;
const TONE = { success: "text-[#12865F]", error: "text-[#D14343]", info: "text-[#1E7BD8]" } as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setItems((l) => l.filter((t) => t.id !== id));
    const t = timers.current.get(id);
    if (t) clearTimeout(t);
    timers.current.delete(id);
  }, []);

  const show = useCallback<ToastApi["show"]>(
    ({ kind = "info", message, description, duration }) => {
      const id = ++seq.current;
      setItems((l) => [...l.slice(-3), { id, kind, message, description }]);
      timers.current.set(id, setTimeout(() => dismiss(id), duration ?? (kind === "error" ? 6500 : 3800)));
    },
    [dismiss],
  );

  useEffect(() => {
    const m = timers.current;
    return () => m.forEach(clearTimeout);
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (message, description) => show({ kind: "success", message, description }),
      error: (message, description) => show({ kind: "error", message, description }),
      info: (message, description) => show({ kind: "info", message, description }),
    }),
    [show],
  );

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[200] flex flex-col items-center gap-2 p-3 sm:items-end sm:p-5" aria-live="polite" aria-atomic="false">
        {items.map((t) => {
          const Icon = ICON[t.kind];
          return (
            <div key={t.id} role={t.kind === "error" ? "alert" : "status"} className="adm-toast pointer-events-auto flex w-full max-w-[380px] items-start gap-3 rounded-xl border border-[#E6ECE9] bg-white p-3.5 shadow-[0_8px_30px_rgba(15,31,26,.12)]">
              <Icon className={cn("mt-0.5 h-[18px] w-[18px] shrink-0", TONE[t.kind])} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-semibold text-[#0F1F1A]">{t.message}</p>
                {t.description && <p className="mt-0.5 text-[13px] text-[#5B6B65]">{t.description}</p>}
              </div>
              <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss" className="-m-1 rounded-md p-1 text-[#8A9791] transition hover:bg-[#F1F5F3] hover:text-[#0F1F1A]">
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}
