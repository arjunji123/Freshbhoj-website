"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CalendarDays, ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { istDateString, shiftIstDate } from "../../../lib/admin/format";
import { useDebouncedValue } from "../../../lib/admin/useAdminQuery";
import { Button } from "./Button";
import { Checkbox, Input, Select } from "./Form";
import { BottomSheet } from "./Overlay";
import { Popover } from "./Menu";
import { cn } from "./cn";
import { useIsMobile } from "./useMedia";

export interface FilterOption {
  value: string;
  label: string;
}
export type FilterDef =
  | { type: "select"; id: string; label: string; options: FilterOption[]; allLabel?: string }
  | { type: "multi"; id: string; label: string; options: FilterOption[] }
  /** Writes two keys (default `from` / `to`, YYYY-MM-DD in IST). */
  | { type: "dateRange"; label: string; fromKey?: string; toKey?: string }
  /** Free-form control (text input, async picker...). `render` gets the current value and a setter (null clears). `chip` labels the active-filter chip. */
  | { type: "custom"; id: string; label: string; render: (p: { value: string; set: (v: string | null) => void; stacked: boolean }) => ReactNode; chip?: (value: string) => string };

export interface FilterBarProps {
  filters: FilterDef[];
  /** Current values, usually `useUrlState().params`. Multi values are comma-joined strings. */
  values: Record<string, string | undefined>;
  /** Patch the values; "" / null removes a key. Wire to `useUrlState().set`. */
  onChange: (patch: Record<string, string | null>) => void;
  /** Show the debounced search box bound to `searchKey`. */
  search?: { key?: string; placeholder?: string };
  /** Extra controls on the right (e.g. a "New" button). */
  actions?: ReactNode;
  className?: string;
}

const PRESETS = [
  { id: "today", label: "Today", days: 0 },
  { id: "7d", label: "Last 7 days", days: 6 },
  { id: "30d", label: "Last 30 days", days: 29 },
] as const;

function presetOf(from?: string, to?: string): string {
  if (!from && !to) return "";
  const today = istDateString();
  for (const p of PRESETS) if (from === shiftIstDate(-p.days) && to === today) return p.id;
  return "custom";
}

const dateKeys = (f: Extract<FilterDef, { type: "dateRange" }>) => [f.fromKey ?? "from", f.toKey ?? "to"] as const;

function DateRangeControl({ def, values, onChange, stacked }: { def: Extract<FilterDef, { type: "dateRange" }>; values: Record<string, string | undefined>; onChange: FilterBarProps["onChange"]; stacked?: boolean }) {
  const [fk, tk] = dateKeys(def);
  const from = values[fk] ?? "";
  const to = values[tk] ?? "";
  const preset = presetOf(from, to);
  const setPreset = (days: number) => onChange({ [fk]: shiftIstDate(-days), [tk]: istDateString() });
  const inner = (
    <div className={cn("flex flex-col gap-3", !stacked && "p-2")}>
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button key={p.id} type="button" onClick={() => setPreset(p.days)} className={cn("rounded-full border px-3 py-1.5 text-[13px] font-semibold transition", preset === p.id ? "border-[#12865F] bg-[#E6F6EF] text-[#0C6446]" : "border-[#DDE5E1] bg-white text-[#3D4D47] hover:bg-[#F6F8F7]")}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[12px] font-semibold text-[#6B7A74]">
          From
          <Input type="date" value={from} max={to || undefined} onChange={(e) => onChange({ [fk]: e.target.value || null })} className="mt-1" />
        </label>
        <label className="text-[12px] font-semibold text-[#6B7A74]">
          To
          <Input type="date" value={to} min={from || undefined} onChange={(e) => onChange({ [tk]: e.target.value || null })} className="mt-1" />
        </label>
      </div>
      {(from || to) && (
        <button type="button" onClick={() => onChange({ [fk]: null, [tk]: null })} className="self-start text-[13px] font-semibold text-[#12865F] hover:underline">
          Clear dates
        </button>
      )}
    </div>
  );
  if (stacked) return inner;
  return (
    <Popover
      width={300}
      align="start"
      label={def.label}
      trigger={({ toggle, ref, props }) => (
        <Button ref={ref} variant="secondary" onClick={toggle} leftIcon={<CalendarDays className="h-4 w-4 text-[#8A9791]" />} rightIcon={<ChevronDown className="h-4 w-4 text-[#8A9791]" />} className={cn((from || to) && "!border-[#12865F]/50 !bg-[#F1FAF6]")} {...props}>
          {preset && preset !== "custom" ? PRESETS.find((p) => p.id === preset)!.label : from || to ? `${from || "…"} → ${to || "…"}` : def.label}
        </Button>
      )}
    >
      {() => inner}
    </Popover>
  );
}

function MultiControl({ def, values, onChange, stacked }: { def: Extract<FilterDef, { type: "multi" }>; values: Record<string, string | undefined>; onChange: FilterBarProps["onChange"]; stacked?: boolean }) {
  const sel = (values[def.id] ?? "").split(",").filter(Boolean);
  const toggle = (v: string) => onChange({ [def.id]: (sel.includes(v) ? sel.filter((s) => s !== v) : [...sel, v]).join(",") || null });
  if (stacked) {
    return (
      <div className="flex flex-wrap gap-1.5">
        {def.options.map((o) => (
          <button key={o.value} type="button" aria-pressed={sel.includes(o.value)} onClick={() => toggle(o.value)} className={cn("rounded-full border px-3 py-1.5 text-[13px] font-semibold transition", sel.includes(o.value) ? "border-[#12865F] bg-[#E6F6EF] text-[#0C6446]" : "border-[#DDE5E1] bg-white text-[#3D4D47]")}>
            {o.label}
          </button>
        ))}
      </div>
    );
  }
  return (
    <Popover
      width={240}
      align="start"
      label={def.label}
      trigger={({ toggle: t, ref, props }) => (
        <Button ref={ref} variant="secondary" onClick={t} rightIcon={<ChevronDown className="h-4 w-4 text-[#8A9791]" />} className={cn(sel.length > 0 && "!border-[#12865F]/50 !bg-[#F1FAF6]")} {...props}>
          {def.label}
          {sel.length > 0 && <span className="rounded-full bg-[#12865F] px-1.5 text-[11.5px] text-white">{sel.length}</span>}
        </Button>
      )}
    >
      {() => (
        <div className="space-y-0.5 p-1">
          {def.options.map((o) => (
            <div key={o.value} className="rounded-md px-1.5 py-1.5 hover:bg-[#F1F5F3]">
              <Checkbox checked={sel.includes(o.value)} onChange={() => toggle(o.value)} label={o.label} />
            </div>
          ))}
        </div>
      )}
    </Popover>
  );
}

function Controls({ filters, values, onChange, stacked }: { filters: FilterDef[]; values: FilterBarProps["values"]; onChange: FilterBarProps["onChange"]; stacked?: boolean }) {
  return (
    <>
      {filters.map((f, i) => {
        const wrap = (label: string, node: ReactNode) =>
          stacked ? (
            <div key={i} className="space-y-2">
              <div className="text-[12px] font-semibold uppercase tracking-wide text-[#8A9791]">{label}</div>
              {node}
            </div>
          ) : (
            <div key={i}>{node}</div>
          );
        if (f.type === "select")
          return wrap(
            f.label,
            <Select aria-label={f.label} value={values[f.id] ?? ""} onChange={(e) => onChange({ [f.id]: e.target.value || null })} className={cn(!stacked && "!w-auto min-w-[140px]", !stacked && values[f.id] && "!border-[#12865F]/50 !bg-[#F1FAF6]")}>
              <option value="">{f.allLabel ?? `All ${f.label.toLowerCase()}`}</option>
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>,
          );
        if (f.type === "custom") return wrap(f.label, f.render({ value: values[f.id] ?? "", set: (v) => onChange({ [f.id]: v }), stacked: !!stacked }));
        if (f.type === "multi") return wrap(f.label, <MultiControl def={f} values={values} onChange={onChange} stacked={stacked} />);
        return wrap(f.label, <DateRangeControl def={f} values={values} onChange={onChange} stacked={stacked} />);
      })}
    </>
  );
}

/** Search + filters. Desktop: inline controls with active chips. Phones: search + "Filters" button opening a bottom sheet. */
export function FilterBar({ filters, values, onChange, search, actions, className }: FilterBarProps) {
  const isMobile = useIsMobile();
  const [sheet, setSheet] = useState(false);
  const sKey = search?.key ?? "q";
  const urlQ = values[sKey] ?? "";
  const [text, setText] = useState(urlQ);
  const [seen, setSeen] = useState(urlQ);
  // The URL changed from elsewhere (Reset, back button): mirror it into the box.
  if (urlQ !== seen) {
    setSeen(urlQ);
    setText(urlQ);
  }
  const debounced = useDebouncedValue(text, 350);
  useEffect(() => {
    if (search && debounced !== urlQ && debounced === text) onChange({ [sKey]: debounced.trim() || null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const chips = useMemo(() => {
    const out: Array<{ key: string; label: string; clear: Record<string, null> }> = [];
    for (const f of filters) {
      if (f.type === "select" && values[f.id]) out.push({ key: f.id, label: `${f.label}: ${f.options.find((o) => o.value === values[f.id])?.label ?? values[f.id]}`, clear: { [f.id]: null } });
      else if (f.type === "custom" && values[f.id]) out.push({ key: f.id, label: `${f.label}: ${f.chip ? f.chip(values[f.id]!) : values[f.id]}`, clear: { [f.id]: null } });
      else if (f.type === "multi") {
        for (const v of (values[f.id] ?? "").split(",").filter(Boolean)) out.push({ key: `${f.id}:${v}`, label: `${f.label}: ${f.options.find((o) => o.value === v)?.label ?? v}`, clear: { [f.id]: null } });
      } else if (f.type === "dateRange") {
        const [fk, tk] = dateKeys(f);
        if (values[fk] || values[tk]) out.push({ key: fk, label: `${f.label}: ${values[fk] || "…"} → ${values[tk] || "…"}`, clear: { [fk]: null, [tk]: null } });
      }
    }
    return out;
  }, [filters, values]);

  const resetAll = () => {
    const patch: Record<string, null> = {};
    if (search) patch[sKey] = null;
    for (const f of filters) {
      if (f.type === "dateRange") {
        const [a, b] = dateKeys(f);
        patch[a] = null;
        patch[b] = null;
      } else patch[f.id] = null;
    }
    setText("");
    onChange(patch);
  };
  const dirty = chips.length > 0 || !!urlQ;
  // multi chips clear one value, not the whole key
  const clearChip = (c: (typeof chips)[number]) => {
    if (c.key.includes(":")) {
      const [id, v] = c.key.split(":");
      onChange({ [id]: (values[id] ?? "").split(",").filter((x) => x && x !== v).join(",") || null });
    } else onChange(c.clear);
  };

  return (
    <div className={cn("mb-4", className)}>
      <div className="flex flex-wrap items-center gap-2">
        {search && (
          <div className="min-w-0 flex-1 basis-[220px] sm:max-w-[360px]">
            <Input
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={search.placeholder ?? "Search…"}
              aria-label="Search"
              leftIcon={<Search />}
              rightSlot={text ? <button type="button" aria-label="Clear search" onClick={() => { setText(""); onChange({ [sKey]: null }); }} className="rounded-md p-1.5 text-[#8A9791] hover:bg-[#EEF3F1]"><X className="h-3.5 w-3.5" /></button> : undefined}
              className="[&::-webkit-search-cancel-button]:hidden"
            />
          </div>
        )}
        {isMobile ? (
          filters.length > 0 && (
            <Button variant="secondary" onClick={() => setSheet(true)} leftIcon={<SlidersHorizontal className="h-4 w-4" />}>
              Filters
              {chips.length > 0 && <span className="rounded-full bg-[#12865F] px-1.5 text-[11.5px] text-white">{chips.length}</span>}
            </Button>
          )
        ) : (
          <Controls filters={filters} values={values} onChange={onChange} />
        )}
        {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
      </div>

      {chips.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5" aria-label="Active filters">
          {chips.map((c) => (
            <span key={c.key} className="adm-fade inline-flex items-center gap-1 rounded-full border border-[#CDEBDD] bg-[#F1FAF6] py-1 pl-2.5 pr-1 text-[12.5px] font-semibold text-[#0C6446]">
              {c.label}
              <button type="button" aria-label={`Remove filter ${c.label}`} onClick={() => clearChip(c)} className="rounded-full p-0.5 hover:bg-[#D6F0E5]">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      {dirty && (
        <button type="button" onClick={resetAll} className={cn("text-[13px] font-semibold text-[#12865F] hover:underline", chips.length ? "ml-1 mt-1.5" : "mt-2")}>
          Reset filters
        </button>
      )}

      <BottomSheet
        open={sheet && isMobile}
        onClose={() => setSheet(false)}
        title="Filters"
        footer={
          <>
            <Button variant="secondary" onClick={resetAll}>
              Reset
            </Button>
            <Button variant="primary" onClick={() => setSheet(false)}>
              Show results
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-5 pb-2">
          <Controls filters={filters} values={values} onChange={onChange} stacked />
        </div>
      </BottomSheet>
    </div>
  );
}
