"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Tag, Trash2 } from "lucide-react";
import { ApiError, kitchenMenuApi, type BulkMenuInput, type BulkMenuResult } from "../../../lib/kitchenApi";
import { Button, ConfirmDialog, Field, Spinner, TextInput } from "./ui";

export const BULK_MAX = 100;
export const BULK_PERCENT_MIN = -50;
export const BULK_PERCENT_MAX = 100;
export const BULK_AMOUNT_MAX = 1000;

/** Bounds check mirrored from the backend so the preview can explain a bad value before any request. */
export function priceValueProblem(mode: "PERCENT" | "AMOUNT", raw: string): string | null {
  if (raw.trim() === "" || raw === "-" || raw === "+") return "Enter the change, e.g. -10 or 25";
  const v = Number(raw);
  if (!Number.isFinite(v)) return "Enter a number";
  if (v === 0) return "Enter a change other than 0";
  if (mode === "PERCENT" && (v < BULK_PERCENT_MIN || v > BULK_PERCENT_MAX)) return `Percent must be between ${BULK_PERCENT_MIN}% and +${BULK_PERCENT_MAX}%`;
  if (mode === "AMOUNT" && Math.abs(v) > BULK_AMOUNT_MAX) return `Amount must be within ±₹${BULK_AMOUNT_MAX}`;
  return null;
}

/**
 * Sticky action bar for the menu's multi-select mode: pause / make live, change price (with preview), delete.
 * Every action is one atomic request; the parent reloads the menu through `onDone`.
 */
export default function BulkMenuBar({
  ids,
  onDone,
  onError,
}: {
  ids: string[];
  onDone: (message: string) => void | Promise<void>;
  onError: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [priceOpen, setPriceOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const overCap = ids.length > BULK_MAX;

  const run = async (input: Omit<BulkMenuInput, "ids">, done: string) => {
    setBusy(true);
    try {
      await kitchenMenuApi.bulk({ ids, ...input });
      await onDone(done);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : "Could not update your menu, please try again");
    } finally {
      setBusy(false);
    }
  };

  const n = ids.length;
  const word = `${n} dish${n === 1 ? "" : "es"}`;
  const disabled = busy || n === 0 || overCap;

  return (
    <>
      <div
        role="toolbar"
        aria-label="Bulk menu actions"
        data-testid="bulk-bar"
        className="fixed bottom-0 left-0 right-0 lg:left-64 z-40 bg-white border-t border-slate-200 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.15)] px-4 py-3 flex flex-wrap items-center gap-2"
      >
        <p className="text-sm font-extrabold text-slate-800 mr-auto" aria-live="polite">
          {n === 0 ? "Select dishes to edit" : `${n} selected`}
          {overCap ? <span className="text-red-600 text-xs font-semibold ml-2">Max {BULK_MAX} at once</span> : null}
        </p>
        <Button variant="outline" className="!py-2 !px-3 !text-xs" disabled={disabled} onClick={() => run({ action: "SET_AVAILABILITY", isAvailable: false }, `${word} paused`)}>
          <Pause size={13} /> Pause
        </Button>
        <Button variant="outline" className="!py-2 !px-3 !text-xs" disabled={disabled} onClick={() => run({ action: "SET_AVAILABILITY", isAvailable: true }, `${word} made live`)}>
          <Play size={13} /> Make live
        </Button>
        <Button variant="outline" className="!py-2 !px-3 !text-xs" disabled={disabled} onClick={() => setPriceOpen(true)}>
          <Tag size={13} /> Change price
        </Button>
        <Button variant="danger" className="!py-2 !px-3 !text-xs" disabled={disabled} onClick={() => setDeleteOpen(true)}>
          <Trash2 size={13} /> Delete
        </Button>
        {busy ? <Spinner className="w-4 h-4 text-[#12865F]" /> : null}
      </div>

      {priceOpen ? (
        <PriceDialog
          ids={ids}
          onClose={() => setPriceOpen(false)}
          onApplied={async (msg) => {
            setPriceOpen(false);
            await onDone(msg);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={deleteOpen}
        title={`Delete ${word}?`}
        description="They will be removed from your menu permanently. To hide them for now, use Pause instead."
        confirmLabel={`Delete ${n}`}
        destructive
        isLoading={busy}
        onConfirm={async () => {
          await run({ action: "DELETE", confirm: true }, `${word} deleted`);
          setDeleteOpen(false);
        }}
        onCancel={() => setDeleteOpen(false)}
      />
    </>
  );
}

function PriceDialog({ ids, onClose, onApplied }: { ids: string[]; onClose: () => void; onApplied: (message: string) => void | Promise<void> }) {
  const [mode, setMode] = useState<"PERCENT" | "AMOUNT">("PERCENT");
  const [raw, setRaw] = useState("");
  const [preview, setPreview] = useState<BulkMenuResult | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const seq = useRef(0);
  const problem = priceValueProblem(mode, raw);

  // Live preview, debounced; stale responses are dropped.
  useEffect(() => {
    setPreview(null);
    setPreviewError(null);
    if (problem) return;
    const mine = ++seq.current;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await kitchenMenuApi.bulk({ ids, action: "CHANGE_PRICE", priceMode: mode, priceValue: Number(raw), preview: true });
        if (mine === seq.current) setPreview(res);
      } catch (err) {
        if (mine === seq.current) setPreviewError(err instanceof ApiError ? err.message : "Could not preview, please try again");
      } finally {
        if (mine === seq.current) setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, raw]);

  const apply = async () => {
    if (problem || previewError || !preview) return;
    setApplying(true);
    try {
      await kitchenMenuApi.bulk({ ids, action: "CHANGE_PRICE", priceMode: mode, priceValue: Number(raw) });
      await onApplied(`Prices updated for ${preview.affected} dish${preview.affected === 1 ? "" : "es"}`);
    } catch (err) {
      setPreviewError(err instanceof ApiError ? err.message : "Could not update prices, please try again");
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4" onClick={applying ? undefined : onClose}>
      <div role="dialog" aria-modal="true" aria-label="Change price" className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-3xl p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-extrabold text-slate-900">Change price for {ids.length} dish{ids.length === 1 ? "" : "es"}</h2>
        <div className="flex gap-2 mt-4 mb-4" role="group" aria-label="Change type">
          {(["PERCENT", "AMOUNT"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => { setMode(m); setRaw(""); }}
              className={`flex-1 rounded-xl px-3 py-2.5 text-xs font-bold ${mode === m ? "bg-[#12865F] text-white" : "bg-slate-100 text-slate-500"}`}
            >
              {m === "PERCENT" ? "By percent (%)" : "By amount (₹)"}
            </button>
          ))}
        </div>
        <Field label={mode === "PERCENT" ? "Change (%), e.g. -10 or 25" : "Change (₹), e.g. -20 or 15"}>
          <TextInput inputMode="decimal" value={raw} onChange={(e) => setRaw(e.target.value.replace(/[^0-9.+-]/g, ""))} placeholder={mode === "PERCENT" ? "-10" : "15"} aria-label="Price change" />
        </Field>
        <p className="text-[11px] text-slate-400 mt-1">
          {mode === "PERCENT" ? `Allowed: ${BULK_PERCENT_MIN}% to +${BULK_PERCENT_MAX}%.` : `Allowed: ±₹${BULK_AMOUNT_MAX}.`} Prices are rounded to whole rupees.
        </p>
        {raw && problem ? <p role="alert" className="text-xs font-semibold text-red-600 mt-2">{problem}</p> : null}
        {previewError ? <p role="alert" className="text-xs font-semibold text-red-600 mt-2">{previewError}</p> : null}

        <div className="mt-4" aria-live="polite">
          {loading ? <div className="flex items-center gap-2 text-xs text-slate-400"><Spinner className="w-3.5 h-3.5" /> Calculating preview</div> : null}
          {preview ? (
            <div data-testid="price-preview" className="rounded-xl border border-slate-100 divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {preview.items.map((i) => (
                <div key={i.id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <span className="truncate font-semibold text-slate-700">{i.name}</span>
                  <span className="shrink-0 font-bold text-slate-500">
                    ₹{String(i.from)} <span className="text-slate-300">→</span> <span className={Number(i.to) > Number(i.from) ? "text-amber-600" : "text-[#12865F]"}>₹{String(i.to)}</span>
                    {i.mrpRemoved ? <span className="ml-1 text-[10px] text-slate-400">(MRP removed)</span> : null}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex gap-3 mt-5">
          <Button variant="ghost" className="flex-1" onClick={onClose} disabled={applying}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={apply} loading={applying} disabled={Boolean(problem) || !preview || Boolean(previewError)}>
            Apply to {ids.length}
          </Button>
        </div>
      </div>
    </div>
  );
}
