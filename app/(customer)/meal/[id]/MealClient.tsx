"use client";

import { KitchenReply } from "../../_browse/KitchenReply";
import { formatDay } from "../../../../lib/timing";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Check, ChevronLeft, Clock, Flame, Heart, Minus, Plus, Share2, ShoppingBag, Star, TriangleAlert } from "lucide-react";
import { CustomerApiError } from "../../../../lib/customerApi";
import { LoginRequiredError } from "../../../../lib/guestGate";
import { addToCart, mealsApi, rupees } from "../../../../lib/browseApi";
import type { CustomizationGroup, MealCard, MealDetail } from "../../../../lib/browseTypes";
import { EmptyState, ErrorState, FoodTypeMark, Img, MealTile, RatingPill, SectionHeader, Skeleton, errMsg, useAsync } from "../../_browse/ui";

const MAX_QTY = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `/meal/<id>?reel=<reelId>` is how the Food Feed links to a dish; the id rides along to attribute the order to that reel. */
function reelFromUrl(): string | undefined {
  const r = new URLSearchParams(window.location.search).get("reel");
  return r && UUID.test(r) ? r : undefined;
}

function minFor(g: CustomizationGroup): number {
  return Math.max(g.minSelect ?? 0, g.isRequired ? 1 : 0);
}

function defaultSelection(groups: CustomizationGroup[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const g of groups) {
    const defs = g.options.filter((o) => o.isDefault).map((o) => o.id);
    out[g.id] = g.maxSelect > 0 ? defs.slice(0, g.maxSelect) : defs;
  }
  return out;
}

function Skel() {
  return (
    <div className="grid lg:grid-cols-2 gap-8" aria-busy aria-label="Loading dish">
      <Skeleton className="aspect-[4/3] rounded-3xl" />
      <div className="space-y-4"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-4 w-1/3" /><Skeleton className="h-24 w-full" /><Skeleton className="h-14 w-full" /></div>
    </div>
  );
}

function Gallery({ meal }: { meal: MealDetail }) {
  const images = useMemo(() => Array.from(new Set([meal.image, ...(meal.images ?? [])].filter(Boolean) as string[])), [meal]);
  const [i, setI] = useState(0);
  return (
    <div>
      <div className="relative aspect-[4/3] rounded-3xl overflow-hidden bg-slate-100">
        <Img src={images[i]} alt={meal.name} sizes="(min-width:1024px) 600px, 100vw" priority className="w-full h-full object-cover" />
        {meal.isBestseller ? <span className="absolute top-4 left-4 rounded-full bg-[#FFC21A] text-[#0D1B1E] text-xs font-extrabold px-3 py-1.5">Bestseller</span> : null}
      </div>
      {images.length > 1 ? (
        <div className="flex gap-2 mt-3 overflow-x-auto" role="group" aria-label="Dish photos">
          {images.map((src, idx) => (
            <button key={src} type="button" onClick={() => setI(idx)} aria-label={`Photo ${idx + 1}`} aria-current={idx === i} className={`w-20 h-16 shrink-0 rounded-xl overflow-hidden border-2 ${idx === i ? "border-[#12865F]" : "border-transparent opacity-70 hover:opacity-100"}`}>
              <Img src={src} w={80} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Nutrition({ meal }: { meal: MealDetail }) {
  const n = meal.nutrition;
  const rows = [
    { label: "Calories", v: n.calories, unit: "kcal" },
    { label: "Protein", v: n.proteinG, unit: "g" },
    { label: "Carbs", v: n.carbsG, unit: "g" },
    { label: "Fat", v: n.fatG, unit: "g" },
    { label: "Fibre", v: n.fiberG, unit: "g" },
  ].filter((r) => r.v != null);
  if (rows.length === 0) return null;
  const split = n.macroSplit;
  return (
    <section aria-label="Nutrition" className="rounded-3xl bg-white border border-slate-200/70 p-5">
      <h2 className="font-extrabold text-lg mb-3 flex items-center gap-2"><Flame size={18} className="text-[#12865F]" />Nutrition{meal.servingSize ? <span className="text-xs font-semibold text-slate-500">per {meal.servingSize}</span> : null}</h2>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {rows.map((r) => (
          <div key={r.label} className="rounded-2xl bg-[#EEFBF4] p-3 text-center">
            <p className="text-xl font-extrabold text-[#0C4A38]">{Math.round(r.v as number)}<span className="text-xs font-bold ml-0.5">{r.unit}</span></p>
            <p className="text-xs font-semibold text-slate-600">{r.label}</p>
          </div>
        ))}
      </div>
      {split && (split.proteinPercent || split.carbsPercent || split.fatPercent) ? (
        <div className="mt-4">
          <div className="flex h-3 rounded-full overflow-hidden" role="img" aria-label={`Protein ${split.proteinPercent} percent, carbs ${split.carbsPercent} percent, fat ${split.fatPercent} percent`}>
            <span style={{ width: `${split.proteinPercent}%`, background: "#12865F" }} />
            <span style={{ width: `${split.carbsPercent}%`, background: "#7BD8AE" }} />
            <span style={{ width: `${split.fatPercent}%`, background: "#FFC21A" }} />
          </div>
          <div className="flex gap-4 mt-2 text-xs font-bold text-slate-600">
            <span>Protein {split.proteinPercent}%</span><span>Carbs {split.carbsPercent}%</span><span>Fat {split.fatPercent}%</span>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function Customizations({ groups, sel, setSel, showErrors }: { groups: CustomizationGroup[]; sel: Record<string, string[]>; setSel: (s: Record<string, string[]>) => void; showErrors: boolean }) {
  const toggle = (g: CustomizationGroup, id: string) => {
    const cur = sel[g.id] ?? [];
    if (cur.includes(id)) return setSel({ ...sel, [g.id]: cur.filter((x) => x !== id) });
    if (g.maxSelect === 1) return setSel({ ...sel, [g.id]: [id] });
    if (g.maxSelect > 0 && cur.length >= g.maxSelect) return;
    setSel({ ...sel, [g.id]: [...cur, id] });
  };
  return (
    <div className="space-y-4">
      {groups.map((g) => {
        const cur = sel[g.id] ?? [];
        const min = minFor(g);
        const bad = showErrors && cur.length < min;
        const single = g.maxSelect === 1;
        return (
          <fieldset key={g.id} className={`rounded-2xl border p-4 ${bad ? "border-red-300 bg-red-50/40" : "border-slate-200 bg-white"}`}>
            <legend className="px-2 -ml-2 font-extrabold text-[#0D1B1E]">
              {g.name}
              <span className={`ml-2 text-xs font-bold ${g.isRequired ? "text-[#12865F]" : "text-slate-500"}`}>
                {g.isRequired ? "Required" : "Optional"}
                {single ? ", choose 1" : g.maxSelect > 0 ? `, choose ${min > 0 && min !== g.maxSelect ? `${min} to ` : "up to "}${g.maxSelect}` : ""}
              </span>
            </legend>
            <div className="grid sm:grid-cols-2 gap-2 mt-2">
              {g.options.map((o) => {
                const on = cur.includes(o.id);
                return (
                  <button key={o.id} type="button" role={single ? "radio" : "checkbox"} aria-checked={on} onClick={() => toggle(g, o.id)} className={`flex items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-left transition-colors ${on ? "border-[#12865F] bg-[#EEFBF4]" : "border-slate-200 hover:border-[#12865F]/50"}`}>
                    <span className={`w-5 h-5 flex items-center justify-center border-2 shrink-0 ${single ? "rounded-full" : "rounded-md"} ${on ? "bg-[#12865F] border-[#12865F] text-white" : "border-slate-300"}`}>{on ? <Check size={12} strokeWidth={3} /> : null}</span>
                    <span className="flex-1 text-sm font-bold text-slate-800">{o.name}</span>
                    {o.priceDelta ? <span className="text-xs font-bold text-slate-500">{o.priceDelta > 0 ? "+" : "-"}{rupees(Math.abs(o.priceDelta))}</span> : null}
                  </button>
                );
              })}
            </div>
            {bad ? <p role="alert" className="text-xs font-bold text-red-600 mt-2">Please choose {min === 1 ? "an option" : `at least ${min} options`}.</p> : null}
          </fieldset>
        );
      })}
    </div>
  );
}

function Reviews({ id }: { id: string }) {
  const { data, loading, error, reload } = useAsync(() => mealsApi.reviews(id, { limit: 6 }), `rev:${id}`);
  return (
    <section aria-label="Reviews">
      <SectionHeader title="Reviews" />
      {loading ? <Skeleton className="h-28 w-full" /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.items.length ? (
        <p className="text-sm text-slate-500">No reviews yet. Be the first to order and review this dish.</p>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {data.items.map((r) => (
            <article key={r.id} className="rounded-2xl bg-white border border-slate-200/70 p-4">
              <div className="flex items-center gap-3 mb-2">
                {r.author.avatar ? <Img src={r.author.avatar} w={36} className="w-9 h-9 rounded-full object-cover" /> : <span className="w-9 h-9 rounded-full bg-[#EEFBF4] text-[#12865F] font-extrabold flex items-center justify-center text-sm">{r.author.initials}</span>}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm truncate">{r.author.name}</p>
                  <p className="text-xs text-slate-500">{new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}{r.isVerified ? " · Verified order" : ""}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-sm font-extrabold"><Star size={14} className="fill-[#FFC21A] text-[#FFC21A]" />{r.rating}</span>
              </div>
              {r.comment ? <p className="text-sm text-slate-700">{r.comment}</p> : null}
              <KitchenReply reply={r.reply} />
              {r.photos.length ? <div className="flex gap-2 mt-2">{r.photos.slice(0, 3).map((p) => <Img key={p} src={p} w={64} className="w-16 h-16 rounded-xl object-cover" />)}</div> : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function Similar({ id }: { id: string }) {
  const { data } = useAsync(() => mealsApi.similar(id), `sim:${id}`);
  const [favs, setFavs] = useState<Record<string, boolean>>({});
  if (!data?.length) return null;
  const onFav = async (m: MealCard) => {
    const cur = favs[m.id] ?? m.isFavorite;
    setFavs((f) => ({ ...f, [m.id]: !cur }));
    try {
      const r = await mealsApi.toggleFavorite(m.id);
      setFavs((f) => ({ ...f, [m.id]: r.isFavorite }));
    } catch {
      setFavs((f) => ({ ...f, [m.id]: cur }));
    }
  };
  return (
    <section aria-label="You may also like">
      <SectionHeader title="You may also like" />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
        {data.slice(0, 8).map((m) => <MealTile key={m.id} meal={{ ...m, isFavorite: favs[m.id] ?? m.isFavorite }} onFavorite={onFav} />)}
      </div>
    </section>
  );
}

function Detail({ meal, onFavorite }: { meal: MealDetail; onFavorite: (v: boolean) => void }) {
  const groups = meal.customizationGroups ?? [];
  const [sel, setSel] = useState<Record<string, string[]>>(() => defaultSelection(groups));
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [shared, setShared] = useState(false);

  const extra = groups.reduce((sum, g) => sum + g.options.filter((o) => (sel[g.id] ?? []).includes(o.id)).reduce((s, o) => s + o.priceDelta, 0), 0);
  const unit = meal.price + extra;
  const total = unit * qty;
  const valid = groups.every((g) => (sel[g.id] ?? []).length >= minFor(g));

  const doAdd = async (replaceCart = false) => {
    if (!valid) {
      setShowErrors(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await addToCart({
        mealId: meal.id,
        quantity: qty,
        customizationIds: Object.values(sel).flat(),
        specialInstructions: note.trim() || undefined,
        replaceCart: replaceCart || undefined,
        sourceReelId: reelFromUrl(),
      });
      setConflict(false);
      setAdded(true);
    } catch (e) {
      if (e instanceof LoginRequiredError) return; // the "Sign in to continue" prompt is open; the add is replayed after sign-in
      if (e instanceof CustomerApiError && e.code === "CART_KITCHEN_CONFLICT") setConflict(true);
      else setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: meal.name, url });
      else {
        await navigator.clipboard.writeText(url);
        setShared(true);
        setTimeout(() => setShared(false), 2000);
      }
    } catch {
      /* cancelled */
    }
  };

  return (
    <div className="space-y-10">
      <div className="grid lg:grid-cols-[1.05fr_1fr] gap-8 lg:gap-12">
        <Gallery meal={meal} />
        <div>
          <div className="flex items-start gap-3">
            <h1 className="text-3xl lg:text-4xl font-extrabold leading-tight flex-1">{meal.name}</h1>
            <button type="button" onClick={share} aria-label="Share dish" className="w-11 h-11 rounded-full bg-white border border-slate-200 flex items-center justify-center hover:border-[#12865F] relative">
              <Share2 size={18} />
              {shared ? <span className="absolute -bottom-7 right-0 text-xs font-bold bg-[#0D1B1E] text-white rounded-md px-2 py-1 whitespace-nowrap">Link copied</span> : null}
            </button>
            <button type="button" onClick={() => onFavorite(!meal.isFavorite)} aria-pressed={meal.isFavorite} aria-label={meal.isFavorite ? "Remove from favourites" : "Save to favourites"} className="w-11 h-11 rounded-full bg-white border border-slate-200 flex items-center justify-center hover:border-red-300">
              <Heart size={19} className={meal.isFavorite ? "fill-red-500 text-red-500" : "text-slate-600"} />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-3 text-sm">
            <FoodTypeMark type={meal.foodType} withLabel />
            <RatingPill rating={meal.rating} count={meal.ratingCount} />
            {meal.ratingCount ? <span className="text-slate-500">({meal.ratingCount})</span> : null}
            <span className="inline-flex items-center gap-1 text-slate-600 font-semibold"><Clock size={14} />{meal.prepTimeMins} min</span>
            {meal.orderCount > 0 ? <span className="text-slate-500">{meal.orderCount}+ orders</span> : null}
          </div>
          <Link href={`/k/${meal.kitchen.slug}`} className="mt-4 inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 pl-4 pr-4 h-10 text-sm font-bold hover:border-[#12865F]">
            {meal.kitchen.name}
            {meal.kitchen.isVerified ? <BadgeCheck size={15} className="text-[#12865F]" /> : null}
            <span className={`text-xs font-extrabold ${meal.kitchen.isOpenNow ? "text-[#12865F]" : "text-slate-400"}`}>{meal.kitchen.isOpenNow ? "Open" : meal.kitchen.closure ? `Closed until ${formatDay(meal.kitchen.closure.until)}` : "Closed"}</span>
          </Link>
          {meal.description ? <p className="mt-4 text-slate-700 leading-relaxed">{meal.description}</p> : null}

          {meal.allergens.length > 0 ? (
            <p className="mt-4 text-sm rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 flex gap-2"><TriangleAlert size={17} className="shrink-0 mt-0.5" /><span><b>Contains:</b> {meal.allergens.join(", ")}</span></p>
          ) : null}
          {meal.ingredients.length > 0 ? <p className="mt-3 text-sm text-slate-600"><b className="text-slate-800">Ingredients:</b> {meal.ingredients.join(", ")}</p> : null}

          <div className="mt-6 flex items-baseline gap-3">
            <p className="text-3xl font-extrabold">{rupees(unit)}</p>
            {meal.mrp && meal.mrp > meal.price ? <><p className="text-slate-400 line-through font-semibold">{rupees(meal.mrp)}</p><span className="text-xs font-extrabold text-[#12865F] bg-[#EEFBF4] rounded-full px-2 py-1">{meal.discountPercent}% off</span></> : null}
          </div>

          {groups.length > 0 ? <div className="mt-6"><Customizations groups={groups} sel={sel} setSel={setSel} showErrors={showErrors} /></div> : null}

          <label className="block mt-5">
            <span className="text-sm font-bold text-slate-700">Special instructions (optional)</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={250} rows={2} placeholder="Less spicy, no onion..." className="mt-1.5 w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#12865F] resize-none" />
          </label>

          <div className="mt-6 flex items-center gap-4 flex-wrap">
            <div className="flex items-center h-14 rounded-full bg-white border-2 border-slate-200" role="group" aria-label="Quantity">
              <button type="button" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty(qty - 1)} className="w-12 h-full flex items-center justify-center text-[#12865F] disabled:text-slate-300"><Minus size={18} /></button>
              <span className="w-8 text-center font-extrabold" aria-live="polite">{qty}</span>
              <button type="button" aria-label="Increase quantity" disabled={qty >= MAX_QTY} onClick={() => setQty(qty + 1)} className="w-12 h-full flex items-center justify-center text-[#12865F] disabled:text-slate-300"><Plus size={18} /></button>
            </div>
            <button type="button" onClick={() => doAdd()} disabled={busy || !meal.isOrderable} className="flex-1 min-w-[220px] h-14 rounded-full bg-[#12865F] text-white font-extrabold text-base hover:bg-[#0C4A38] disabled:bg-slate-300 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 shadow-[0_16px_30px_-14px_rgba(18,134,95,0.8)] transition-colors">
              <ShoppingBag size={19} />
              {!meal.isOrderable ? (meal.kitchen.isOpenNow ? "Currently unavailable" : meal.kitchen.closure ? `Closed until ${formatDay(meal.kitchen.closure.until)}` : "Kitchen is closed") : busy ? "Adding..." : `Add to cart · ${rupees(total)}`}
            </button>
          </div>
          {error ? <p role="alert" className="mt-3 text-sm font-bold text-red-600">{error}</p> : null}
          {added ? (
            <p role="status" className="mt-3 rounded-2xl bg-[#EEFBF4] text-[#0C4A38] px-4 py-3 text-sm font-bold flex items-center justify-between gap-3">
              <span className="flex items-center gap-2"><Check size={17} />Added to your cart</span>
              <Link href="/cart" className="underline font-extrabold">View cart</Link>
            </p>
          ) : null}
        </div>
      </div>

      <Nutrition meal={meal} />
      <Reviews id={meal.id} />
      <Similar id={meal.id} />

      {conflict ? (
        <div className="fixed inset-0 z-[90] bg-black/50 flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="conflict-title">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl">
            <h2 id="conflict-title" className="text-xl font-extrabold">Start a new cart?</h2>
            <p className="text-slate-600 mt-2 text-sm">Your cart has dishes from another kitchen. You can order from one kitchen at a time, so adding this will clear your current cart.</p>
            <div className="flex gap-3 mt-5">
              <button type="button" onClick={() => setConflict(false)} className="flex-1 h-12 rounded-full border-2 border-slate-200 font-extrabold">Keep my cart</button>
              <button type="button" disabled={busy} onClick={() => doAdd(true)} className="flex-1 h-12 rounded-full bg-[#12865F] text-white font-extrabold disabled:opacity-60">{busy ? "Replacing..." : "Replace cart"}</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function MealClient({ id, initial }: { id: string; initial?: MealDetail | null }) {
  const { data, loading, error, reload, setData } = useAsync(() => mealsApi.detail(id), `meal:${id}`, true, initial);

  useEffect(() => {
    if (data?.name) document.title = `${data.name} | FreshBhoj`;
  }, [data?.name]);

  const onFavorite = async (next: boolean) => {
    setData((p) => (p ? { ...p, isFavorite: next } : p));
    try {
      const r = await mealsApi.toggleFavorite(id);
      setData((p) => (p ? { ...p, isFavorite: r.isFavorite } : p));
    } catch {
      setData((p) => (p ? { ...p, isFavorite: !next } : p));
    }
  };

  return (
    <div className="fb-rise">
      <Link href="/explore" className="inline-flex items-center gap-1 text-sm font-bold text-[#12865F] mb-4 hover:underline"><ChevronLeft size={16} />Back to Explore</Link>
      {loading ? <Skel /> : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data ? (
        <EmptyState title="Dish not found" hint="This dish may have been removed." action={<Link href="/explore" className="inline-flex h-10 items-center px-5 rounded-full bg-[#12865F] text-white text-sm font-extrabold">Explore dishes</Link>} />
      ) : (
        <Detail key={data.id} meal={data} onFavorite={onFavorite} />
      )}
    </div>
  );
}
