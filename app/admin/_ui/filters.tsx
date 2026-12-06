"use client";

import { useEffect, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { adminGet, type Paged } from "../../../lib/admin/adminApi";
import { useAdminQuery, useDebouncedValue } from "../../../lib/admin/useAdminQuery";
import { Button } from "./Button";
import { Input } from "./Form";
import { Popover } from "./Menu";
import { Spinner } from "./Feedback";
import { cn } from "./cn";

/** Debounced free-text filter for FilterBar `custom` filters (e.g. city). */
export function TextFilter({ value, set, placeholder, stacked, numeric, width = 150 }: { value: string; set: (v: string | null) => void; placeholder: string; stacked?: boolean; numeric?: boolean; width?: number }) {
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    setText(value);
  }
  const debounced = useDebouncedValue(text, 400);
  useEffect(() => {
    if (debounced !== value && debounced === text) set(debounced.trim() || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  return (
    <Input
      value={text}
      onChange={(e) => setText(numeric ? e.target.value.replace(/\D/g, "") : e.target.value)}
      inputMode={numeric ? "numeric" : undefined}
      placeholder={placeholder}
      aria-label={placeholder}
      style={!stacked ? { width } : undefined}
      className={cn(!stacked && value && "!border-[#12865F]/50 !bg-[#F1FAF6]")}
      rightSlot={text ? <button type="button" aria-label="Clear" onClick={() => { setText(""); set(null); }} className="rounded-md p-1.5 text-[#8A9791] hover:bg-[#EEF3F1]"><X className="h-3.5 w-3.5" /></button> : undefined}
    />
  );
}

const nameCache = new Map<string, string>();
export const kitchenChipLabel = (id: string) => nameCache.get(id) ?? "Selected";

interface KitchenOpt {
  id: string;
  name: string;
  city: string | null;
}

/** Searchable kitchen picker (writes the kitchen id). Used by meals / content filters. */
export function KitchenPicker({ value, set, stacked, label = "Kitchen" }: { value: string; set: (v: string | null) => void; stacked?: boolean; label?: string }) {
  const [text, setText] = useState("");
  const q = useDebouncedValue(text, 300);
  const list = useAdminQuery<Paged<KitchenOpt>>(`kitchen-picker?${q}`, (signal) => adminGet("/admin/kitchens", { q: q || undefined, limit: 8, sort: "name", order: "asc" }, { signal }), { staleTime: 60_000 });
  const selected = useAdminQuery<{ kitchen: { name: string } }>(value ? `kitchen-picker-one?${value}` : null, (signal) => adminGet(`/admin/kitchens/${value}`, undefined, { signal }), { staleTime: 300_000 });
  const name = selected.data?.kitchen.name ?? (value ? nameCache.get(value) : undefined);
  if (value && selected.data) nameCache.set(value, selected.data.kitchen.name);
  return (
    <Popover
      width={stacked ? undefined : 300}
      align="start"
      label={label}
      trigger={({ toggle, ref, props }) => (
        <Button ref={ref} variant="secondary" onClick={toggle} rightIcon={<ChevronDown className="h-4 w-4 text-[#8A9791]" />} className={cn(stacked && "w-full justify-between", value && "!border-[#12865F]/50 !bg-[#F1FAF6]")} {...props}>
          <span className="max-w-[160px] truncate">{value ? name ?? "Selected kitchen" : `All ${label.toLowerCase()}s`}</span>
        </Button>
      )}
    >
      {(close) => (
        <div className="p-1">
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search kitchens…" leftIcon={<Search />} aria-label="Search kitchens" data-autofocus />
          <div className="mt-1.5">
            {value && (
              <button type="button" role="menuitem" onClick={() => { set(null); close(); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13.5px] font-medium text-[#B42323] hover:bg-[#FDECEC]">
                <X className="h-4 w-4" /> Clear selection
              </button>
            )}
            {list.isLoading && (
              <div className="grid place-items-center py-6">
                <Spinner />
              </div>
            )}
            {list.data?.items.length === 0 && <div className="px-3 py-5 text-center text-[13px] text-[#6B7A74]">No kitchens match.</div>}
            {list.data?.items.map((k) => (
              <button
                key={k.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  nameCache.set(k.id, k.name);
                  set(k.id);
                  close();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13.5px] hover:bg-[#F1F5F3]"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-[#0F1F1A]">{k.name}</span>
                  {k.city && <span className="block truncate text-[12px] text-[#6B7A74]">{k.city}</span>}
                </span>
                {k.id === value && <Check className="h-4 w-4 text-[#12865F]" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </Popover>
  );
}
