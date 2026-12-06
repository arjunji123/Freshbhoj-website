"use client";

import { useState } from "react";
import { Check, Search, X } from "lucide-react";
import { adminGet } from "../../../lib/admin/adminApi";
import { useAdminQuery, useDebouncedValue } from "../../../lib/admin/useAdminQuery";
import { Input, Spinner } from "../_ui";

interface Hit {
  id: string;
  name: string;
  sub?: string;
}
const CFG = {
  meal: { list: "/admin/catalog/meals", detail: "/admin/catalog/meals", noun: "meal", sub: (r: { kitchen?: { name?: string } }) => r.kitchen?.name },
  kitchen: { list: "/admin/kitchens", detail: "/admin/kitchens", noun: "kitchen", sub: (r: { city?: string | null }) => r.city ?? undefined },
} as const;

/** Search-as-you-type picker for a meal or kitchen id (admin list endpoints). Shows the resolved name for the current id. */
export default function EntityPicker({ kind, value, onChange, invalid }: { kind: "meal" | "kitchen"; value: string; onChange: (id: string) => void; invalid?: boolean }) {
  const cfg = CFG[kind];
  const [text, setText] = useState("");
  const [focus, setFocus] = useState(false);
  const term = useDebouncedValue(text.trim(), 300);
  const isUuid = /^[0-9a-fA-F-]{36}$/.test(value);

  const current = useAdminQuery<{ id: string; name: string }>(isUuid ? `content/pick/${kind}/${value}` : null, (signal) => adminGet(`${cfg.detail}/${value}`, undefined, { signal }), { staleTime: 300_000 });
  const results = useAdminQuery<{ items: Array<Record<string, unknown> & { id: string; name: string }> }>(
    focus && term.length >= 2 ? `content/pick/${kind}?q=${term}` : null,
    (signal) => adminGet(cfg.list, { q: term, limit: 8 }, { signal }),
    { staleTime: 60_000 },
  );
  const hits: Hit[] = (results.data?.items ?? []).map((r) => ({ id: r.id, name: r.name, sub: (cfg.sub as (r: unknown) => string | undefined)(r) }));

  if (value && isUuid) {
    return (
      <div className={`flex items-center gap-2 rounded-lg border bg-[#F1FAF6] px-3 py-2 ${invalid ? "border-[#D14343]" : "border-[#BFE4D3]"}`}>
        <Check className="h-4 w-4 shrink-0 text-[#12865F]" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13.5px] font-semibold text-[#0F1F1A]">{current.data?.name ?? (current.error ? "Unknown " + cfg.noun : "Loading…")}</div>
          <div className="truncate font-mono text-[11.5px] text-[#6B7A74]">{value}</div>
        </div>
        <button type="button" aria-label={`Change ${cfg.noun}`} onClick={() => { onChange(""); setText(""); }} className="rounded-md p-1.5 text-[#5B6B65] hover:bg-white">
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }
  const pasted = /^[0-9a-fA-F-]{36}$/.test(text.trim());
  return (
    <div className="relative">
      <Input
        value={text} invalid={invalid} leftIcon={<Search />} placeholder={`Search ${cfg.noun}s by name, or paste an id`}
        onChange={(e) => { setText(e.target.value); if (/^[0-9a-fA-F-]{36}$/.test(e.target.value.trim())) onChange(e.target.value.trim()); }}
        onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)}
        rightSlot={results.isFetching && term.length >= 2 ? <Spinner /> : undefined}
      />
      {focus && term.length >= 2 && !pasted && (
        <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-xl border border-[#DDE5E1] bg-white p-1 shadow-[0_12px_32px_rgba(15,31,26,.14)]">
          {hits.length === 0 && !results.isFetching && <li className="px-3 py-3 text-[13px] text-[#6B7A74]">No {cfg.noun} matches “{term}”.</li>}
          {hits.map((h) => (
            <li key={h.id}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(h.id); setText(""); }} className="flex w-full flex-col rounded-lg px-3 py-2 text-left hover:bg-[#F1F5F3]">
                <span className="truncate text-[13.5px] font-semibold text-[#0F1F1A]">{h.name}</span>
                {h.sub && <span className="truncate text-[12px] text-[#6B7A74]">{h.sub}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
