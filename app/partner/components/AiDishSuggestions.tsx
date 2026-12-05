"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { ApiError, catalogApi, kitchenMenuApi, kitchenProfileApi, type AiDraftMenuItem } from "../../../lib/kitchenApi";
import { Button, Card, Field, TextInput } from "./ui";

interface Row {
  id: number;
  selected: boolean;
  name: string;
  description: string;
  price: string;
  priceHint: string | null;
  meal: AiDraftMenuItem["meal"];
}

let rowSeq = 0;
const toRow = (item: AiDraftMenuItem): Row => ({
  id: ++rowSeq,
  selected: true,
  name: item.meal.name,
  description: item.meal.description ?? "",
  price: item.meal.price >= 1 ? String(Math.round(item.meal.price)) : "",
  priceHint: item.priceRange ? `Typical ₹${Math.round(item.priceRange.minRs)} to ₹${Math.round(item.priceRange.maxRs)}` : null,
  meal: item.meal,
});

/**
 * Optional helper on the "Add a dish" page: AI proposes starter dishes, the owner
 * edits or unticks each one, then adds them. They are saved as HIDDEN drafts
 * (no photo and no nutrition yet), so nothing goes live until the owner finishes each one.
 */
export default function AiDishSuggestions({ onAdded }: { onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [kitchenName, setKitchenName] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [city, setCity] = useState<string | undefined>();
  const [cuisine, setCuisine] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [categorySlugs, setCategorySlugs] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    kitchenProfileApi
      .get()
      .then((p) => {
        setKitchenName((cur) => cur || p.name || "");
        setCity(p.city || undefined);
        setCuisine((cur) => cur || (p.specialities ?? []).join(", "));
      })
      .catch(() => undefined); // the owner can type the name by hand
    catalogApi
      .categories()
      .then((list) => setCategorySlugs((Array.isArray(list) ? list : []).map((c) => c.slug)))
      .catch(() => undefined);
  }, [open]);

  const generate = async () => {
    if (kitchenName.trim().length < 3) return setError("Enter your kitchen name first.");
    setError(null);
    setNotice(null);
    setIsGenerating(true);
    try {
      const draft = await kitchenProfileApi.aiDraft({
        kitchenName: kitchenName.trim(),
        cuisine: cuisine.trim() || undefined,
        city,
        language: "en",
        includeMenu: true,
      });
      if (draft.source === "TEMPLATE") setNotice(draft.notice || "These are generic starter ideas, not personalised AI suggestions.");
      if (draft.menu.length === 0) {
        setRows([]);
        setError("No dishes were suggested this time. Try again, or add your dishes below.");
      } else {
        setRows(draft.menu.slice(0, 10).map(toRow));
      }
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 429
          ? "You have used all your AI drafts for this hour (10 per hour). Please try again later, or add your dishes below."
          : err instanceof ApiError && err.status !== 404 && err.status !== 0
            ? err.message
            : "The AI helper is not available right now. You can add your dishes below.",
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const update = (id: number, patch: Partial<Row>) => setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const chosen = rows.filter((r) => r.selected);
  const invalid = chosen.find((r) => r.name.trim().length < 2 || !/^\d+$/.test(r.price) || Number(r.price) < 1);

  const addSelected = async () => {
    if (chosen.length === 0) return setError("Tick at least one dish to add.");
    if (invalid) return setError(`Give "${invalid.name || "each dish"}" a name and a price of ₹1 or more.`);
    setError(null);
    setIsAdding(true);
    const failed: string[] = [];
    for (const r of chosen) {
      try {
        const { meal } = r;
        await kitchenMenuApi.create({
          ...meal,
          name: r.name.trim().slice(0, 80),
          description: r.description.trim() || undefined,
          images: [],
          price: Number(r.price),
          categorySlug: meal.categorySlug && categorySlugs.includes(meal.categorySlug) ? meal.categorySlug : undefined,
          slots: meal.slots && meal.slots.length > 0 ? meal.slots : undefined,
          calories: 0,
          proteinG: 0,
          isAvailable: false,
        });
      } catch {
        failed.push(r.name);
      }
    }
    setIsAdding(false);
    if (failed.length === 0) {
      onAdded();
    } else {
      setRows((prev) => prev.filter((r) => failed.includes(r.name)));
      setError(`${chosen.length - failed.length} added. Could not add: ${failed.join(", ")}. Please try those again.`);
    }
  };

  if (!open) {
    return (
      <Card className="mb-6 !p-4 !bg-[#12865F]/5 !border-[#12865F]/20">
        <div className="flex flex-wrap items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#12865F]/10 text-[#12865F] flex items-center justify-center shrink-0">
            <Sparkles size={18} />
          </span>
          <div className="flex-1 min-w-[12rem]">
            <p className="text-sm font-extrabold text-slate-800">Starting fresh? Get dish ideas</p>
            <p className="text-xs text-slate-500">AI suggests a few starter dishes. You choose, edit and add only the ones you cook.</p>
          </div>
          <Button variant="outline" className="!py-2 !px-3.5 !text-xs" onClick={() => setOpen(true)}>
            Suggest dishes with AI
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="mb-6 !border-[#12865F]/20">
      <div className="flex items-center gap-2 mb-1">
        <Sparkles size={16} className="text-[#12865F]" />
        <h2 className="text-base font-extrabold text-slate-900">Starter dish ideas</h2>
      </div>
      <p className="text-xs text-slate-500 mb-4">
        These are AI suggestions, not your real menu. Untick what you do not cook and fix names and prices. Added dishes stay hidden from customers until
        you add a photo and nutrition and turn them on.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
        <Field label="Kitchen name">
          <TextInput value={kitchenName} onChange={(e) => setKitchenName(e.target.value)} maxLength={80} />
        </Field>
        <Field label="What do you cook? (optional)">
          <TextInput value={cuisine} onChange={(e) => setCuisine(e.target.value)} placeholder="e.g. North Indian thali" maxLength={80} />
        </Field>
      </div>
      <div className="flex gap-3 mb-4">
        <Button onClick={generate} loading={isGenerating}>
          <Sparkles size={15} /> {rows.length > 0 ? "Suggest again" : "Suggest dishes"}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)} disabled={isGenerating || isAdding}>
          Close
        </Button>
      </div>

      {isGenerating ? <p className="text-xs font-semibold text-slate-500 mb-3">Thinking up dishes. This can take up to 15 seconds, please wait.</p> : null}
      {notice ? <p className="text-xs font-semibold text-amber-700 mb-3">{notice}</p> : null}
      {rows.length > 0 ? (
        <div className="flex flex-col gap-3">
          {rows.map((r) => (
            <div key={r.id} className={`rounded-2xl border p-3 flex flex-col gap-2 ${r.selected ? "border-[#12865F]/30 bg-white" : "border-slate-100 bg-slate-50 opacity-60"}`}>
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={r.selected}
                  onChange={(e) => update(r.id, { selected: e.target.checked })}
                  className="w-5 h-5 accent-[#12865F] shrink-0"
                  aria-label={`Add ${r.name}`}
                />
                <TextInput value={r.name} onChange={(e) => update(r.id, { name: e.target.value })} maxLength={80} aria-label="Dish name" />
                <div className="flex items-center gap-1 shrink-0 w-28">
                  <span className="text-sm font-bold text-slate-500">₹</span>
                  <TextInput
                    inputMode="numeric"
                    value={r.price}
                    onChange={(e) => update(r.id, { price: e.target.value.replace(/\D/g, "").slice(0, 5) })}
                    placeholder="Price"
                    aria-label="Price"
                  />
                </div>
              </div>
              {r.description ? <p className="text-xs text-slate-500 pl-8">{r.description}</p> : null}
              <p className="text-[11px] font-bold text-slate-400 pl-8">
                {r.meal.foodType === "VEG" || r.meal.foodType === "VEGAN" ? "Veg" : "Non-veg"}
                {r.priceHint ? ` · ${r.priceHint}` : ""}
              </p>
            </div>
          ))}
          <Button onClick={addSelected} loading={isAdding} disabled={chosen.length === 0} className="self-start">
            Add {chosen.length} {chosen.length === 1 ? "dish" : "dishes"} to my menu
          </Button>
        </div>
      ) : null}
      {error ? <p className="text-xs font-semibold text-red-600 mt-3">{error}</p> : null}
    </Card>
  );
}
