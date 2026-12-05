"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Beef, Check, Droplets, Flame, Leaf, Pencil, Store, Target, Trophy } from "lucide-react";
import BhojFitIcon from "../../Components/BhojFitIcon";
import { fitApi } from "../../../lib/accountApi";
import { cartNutrition } from "../../../lib/fitCart";
import { useCart } from "../../../lib/useCartCount";
import { kitchenHref } from "../../../lib/accountLinks";
import type { GoalTag, MealCard } from "../../../lib/accountTypes";
import { MealTile } from "../_account/cards";
import { Card, ErrorState, Field, LoadMore, Modal, GhostBtn, PrimaryBtn, Skeleton, SkeletonGrid, inputCls, useLoad, usePaged } from "../_account/ui";

// ── Targets: same Mifflin-St Jeor maths as the app (`features/fit/fit.utils.ts`) ──
type Sex = "MALE" | "FEMALE";
type Activity = "LIGHT" | "MODERATE" | "ACTIVE";
type FitGoal = "ALL" | "MUSCLE_GAIN" | "FAT_LOSS" | "BALANCED";
interface FitProfile { sex: Sex; age: number; heightCm: number; weightKg: number; activity: Activity; goal: FitGoal }
interface Targets { kcal: number; proteinG: number; carbsG: number; fatG: number }

const HEALTHY: GoalTag[] = ["HIGH_PROTEIN", "LOW_CALORIE", "WEIGHT_LOSS", "HEALTHY_LIFESTYLE"];
const GOALS: Array<{ key: FitGoal; label: string; hint: string; tags: GoalTag[] }> = [
  { key: "ALL", label: "All meals", hint: "Everything healthy", tags: [...HEALTHY, "MUSCLE_GAIN"] },
  { key: "MUSCLE_GAIN", label: "Build muscle", hint: "High protein", tags: ["MUSCLE_GAIN", "HIGH_PROTEIN"] },
  { key: "FAT_LOSS", label: "Lose fat", hint: "Light and lean", tags: ["WEIGHT_LOSS", "LOW_CALORIE"] },
  { key: "BALANCED", label: "Eat balanced", hint: "Everyday healthy", tags: ["HEALTHY_LIFESTYLE"] },
];
const ACTIVITIES: Array<{ key: Activity; label: string; hint: string; factor: number }> = [
  { key: "LIGHT", label: "Light", hint: "1-2 workouts a week", factor: 1.375 },
  { key: "MODERATE", label: "Regular", hint: "3-4 workouts a week", factor: 1.55 },
  { key: "ACTIVE", label: "Intense", hint: "5+ workouts a week", factor: 1.725 },
];
const TIPS = [
  "Aim for 20-30g of protein in each main meal.",
  "Eat your protein first. It keeps you full for longer.",
  "A glass of water before a meal helps you eat just enough.",
  "Pair carbs with protein to avoid an energy crash.",
  "Sleep is when your muscles actually grow. Aim for 7+ hours.",
];
const WATER_GOAL = 8;
const GLASS_L = 0.25;
const PROFILE_KEY = "fb_fit_profile";
const WATER_KEY = "fb_fit_water";
const MACRO = { kcal: "#F97316", protein: "#12865F", carbs: "#E0A800", fat: "#3B82F6" };

const round5 = (n: number) => Math.round(n / 5) * 5;
function calcTargets(p: FitProfile): Targets {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === "MALE" ? 5 : -161);
  const tdee = base * (ACTIVITIES.find((a) => a.key === p.activity)?.factor ?? 1.55);
  const adjust = p.goal === "MUSCLE_GAIN" ? 300 : p.goal === "FAT_LOSS" ? -450 : 0;
  const kcal = Math.max(1200, round5(tdee + adjust));
  const perKg = p.goal === "MUSCLE_GAIN" ? 2 : p.goal === "FAT_LOSS" ? 1.9 : 1.5;
  const proteinG = Math.round(p.weightKg * perKg);
  const fatG = Math.round((kcal * 0.27) / 9);
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
  return { kcal, proteinG, carbsG, fatG };
}

const todayKey = () => new Date().toDateString();

export default function MyFitPage() {
  const [profile, setProfile] = useState<FitProfile | null>(null);
  const [ready, setReady] = useState(false);
  const [glasses, setGlasses] = useState(0);
  const [goal, setGoal] = useState<FitGoal>("ALL");
  const [editing, setEditing] = useState(false);
  const [filters, setFilters] = useState({ highProtein: false, lowCal: false, vegOnly: false, openNow: false });

  useEffect(() => {
    // Read local storage after mount (SSR-safe); deferred so state is set outside the effect body.
    void Promise.resolve().then(() => {
    try {
      const raw = window.localStorage.getItem(PROFILE_KEY);
      if (raw) {
        const p = JSON.parse(raw) as FitProfile;
        setProfile(p);
        setGoal(p.goal);
      }
      const w = JSON.parse(window.localStorage.getItem(WATER_KEY) ?? "null") as { day: string; glasses: number } | null;
      if (w && w.day === todayKey()) setGlasses(w.glasses);
    } catch { /* ignore corrupted local data */ }
    setReady(true);
    });
  }, []);

  const targets = useMemo(() => (profile ? calcTargets(profile) : null), [profile]);
  const { cart } = useCart();
  const inCart = useMemo(() => cartNutrition(cart), [cart]);
  const saveProfile = (p: FitProfile) => {
    setProfile(p);
    setGoal(p.goal);
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
    setEditing(false);
  };
  const setWater = (n: number) => {
    const v = Math.max(0, Math.min(WATER_GOAL, n));
    setGlasses(v);
    window.localStorage.setItem(WATER_KEY, JSON.stringify({ day: todayKey(), glasses: v }));
  };

  const overview = useLoad(() => fitApi.overview(8), []);
  const streak = useLoad(() => fitApi.streak(), []);
  const tags = GOALS.find((g) => g.key === goal)?.tags ?? GOALS[0].tags;
  const feed = usePaged(
    (page) => fitApi.meals({ page, limit: 12, goalTags: tags, minProtein: filters.highProtein ? 30 : undefined, maxCalories: filters.lowCal ? 400 : undefined, foodTypes: filters.vegOnly ? ["VEG", "VEGAN"] : undefined, openOnly: filters.openNow ? true : undefined }),
    [goal, filters.highProtein, filters.lowCal, filters.vegOnly, filters.openNow],
  );
  const tip = TIPS[new Date().getDate() % TIPS.length];

  return (
    <div className="fb-rise flex flex-col gap-8">
      {/* Hero */}
      <section aria-label="Bhoj Fit" className="rounded-[2rem] text-white p-7 lg:p-10 grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-8 items-center" style={{ background: "linear-gradient(135deg,#0A3326 0%,#0F5A42 55%,#12805C 100%)" }}>
        <div>
          <div className="flex items-center gap-3 mb-4"><BhojFitIcon size={52} /><h1 className="text-3xl lg:text-4xl font-extrabold">Bhoj Fit</h1></div>
          {!ready ? <Skeleton className="h-24 !bg-white/15" /> : targets && profile ? (
            <>
              <p className="text-white/80 font-semibold mb-4">Your daily target</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Macro label="Calories" value={targets.kcal} unit="kcal" color={MACRO.kcal} />
                <Macro label="Protein" value={targets.proteinG} unit="g" color="#C6F432" />
                <Macro label="Carbs" value={targets.carbsG} unit="g" color={MACRO.carbs} />
                <Macro label="Fat" value={targets.fatG} unit="g" color="#60A5FA" />
              </div>
              <div className="mt-5 grid gap-3" aria-label="Today versus your cart">
                <p className="text-white/80 font-semibold">Today: {Math.max(0, targets.kcal - inCart.kcal)} kcal left</p>
                <TodayBar label="Calories" value={inCart.kcal} target={targets.kcal} unit="kcal" />
                <TodayBar label="Protein" value={inCart.proteinG} target={targets.proteinG} unit="g" />
                <p className="text-sm text-white/80">
                  {inCart.kcal === 0
                    ? `Nothing in your cart yet. You need ${targets.proteinG}g of protein today.`
                    : targets.proteinG - inCart.proteinG <= 0
                      ? "Your cart covers your protein for the day."
                      : `Your cart still leaves ${Math.round(targets.proteinG - inCart.proteinG)}g of protein to go.`}
                </p>
              </div>
              <button type="button" onClick={() => setEditing(true)} className="mt-5 inline-flex items-center gap-2 h-11 px-5 rounded-full bg-white/15 hover:bg-white/25 font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><Pencil size={16} /> Edit my target</button>
            </>
          ) : (
            <>
              <h2 className="text-2xl font-extrabold">Know what to eat today</h2>
              <p className="text-white/80 mt-2 max-w-md">Answer a few questions and get your daily calories and protein. Every meal then shows how well it fits.</p>
              <button type="button" onClick={() => setEditing(true)} className="mt-5 inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[#C6F432] text-[#0A3326] font-extrabold hover:brightness-95 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><Target size={18} /> Set my daily target</button>
            </>
          )}
        </div>
        <p className="hidden lg:block text-white/70 italic text-lg leading-relaxed border-l-2 border-[#C6F432]/60 pl-5">{tip}</p>
      </section>

      {/* Streak + hydration */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6">
          {streak.loading ? <Skeleton className="h-32" /> : streak.error || !streak.data ? (
            <div><p className="font-extrabold text-[#0D1B1E] flex items-center gap-2"><Trophy size={18} className="text-[#12865F]" /> Fit streak</p><p className="text-slate-500 mt-2 text-sm">We couldn&apos;t load your streak. <button type="button" className="font-bold text-[#12865F] underline" onClick={streak.reload}>Retry</button></p></div>
          ) : (
            <>
              <div className="flex items-center gap-4">
                <span className="w-14 h-14 rounded-2xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><Flame size={26} /></span>
                <div className="flex-1">
                  <p className="text-2xl font-extrabold text-[#0D1B1E]">{streak.data.current} day streak</p>
                  <p className="text-sm text-slate-500">{streak.data.todayDone ? "Done for today. Come back tomorrow to keep it going." : streak.data.current > 0 ? "Order a Fit meal today to keep your streak." : "Order a Fit meal to start your streak."}</p>
                </div>
                <div className="text-center"><p className="text-2xl font-extrabold text-[#0C4A38]">{streak.data.best}</p><p className="text-xs font-bold text-slate-400">best</p></div>
              </div>
              <div className="flex justify-between mt-5">
                {streak.data.week.map((d, i) => (
                  <div key={d.date} className="flex flex-col items-center gap-1.5">
                    <span className={`w-9 h-9 rounded-full flex items-center justify-center border-2 ${d.done ? "bg-[#C6F432] border-[#C6F432] text-[#0A3326]" : i === streak.data!.week.length - 1 ? "border-[#12865F]" : "border-slate-200"}`}>{d.done ? <Check size={16} strokeWidth={3} /> : null}</span>
                    <span className="text-xs font-bold text-slate-400">{"SMTWTFS"[new Date(`${d.date}T00:00:00Z`).getUTCDay()]}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>

        <Card className="p-6 !bg-[#E8F6FF] !border-sky-100">
          <div className="flex items-center gap-4">
            <span className="w-14 h-14 rounded-2xl bg-white text-sky-600 flex items-center justify-center"><Droplets size={26} /></span>
            <div className="flex-1">
              <p className="text-2xl font-extrabold text-[#0B3A66]">Hydration</p>
              <p className="text-sm text-[#3F6C94]">{glasses >= WATER_GOAL ? "Goal reached. Great job!" : glasses === 0 ? "Tap a drop after every glass" : `${WATER_GOAL - glasses} ${WATER_GOAL - glasses === 1 ? "glass" : "glasses"} to go`}</p>
            </div>
            <p className="text-xl font-extrabold text-[#0B3A66]">{(glasses * GLASS_L).toFixed(2).replace(/0$/, "")}<span className="text-sm font-bold text-[#3F6C94]"> / {WATER_GOAL * GLASS_L} L</span></p>
          </div>
          <div className="flex gap-2 mt-5 flex-wrap">
            {Array.from({ length: WATER_GOAL }).map((_, i) => (
              <button key={i} type="button" aria-label={`${i + 1} glass${i ? "es" : ""}`} aria-pressed={i < glasses} onClick={() => setWater(i + 1 === glasses ? i : i + 1)} className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${i < glasses ? "bg-sky-500 text-white" : "bg-white/85 text-sky-300 hover:text-sky-500"}`}><Droplets size={18} /></button>
            ))}
          </div>
        </Card>
      </div>

      {/* Rails */}
      {overview.error ? <ErrorState message={overview.error} onRetry={overview.reload} /> : (
        <>
          <Rail title="Protein champions" subtitle="The most protein per plate" loading={overview.loading} meals={overview.data?.proteinChampions} />
          <Rail title="Light & lean" subtitle="Under 450 kcal, still filling" loading={overview.loading} meals={overview.data?.lightAndLean} />
          {overview.data?.kitchens?.length ? (
            <section aria-label="Bhoj Fit kitchens">
              <h2 className="text-2xl font-extrabold text-[#0D1B1E]">Bhoj Fit kitchens</h2>
              <p className="text-slate-500 mb-4">Kitchens with Bhoj Fit meals</p>
              <div className="flex gap-4 overflow-x-auto pb-2 -mx-1 px-1">
                {overview.data.kitchens.map((k) => (
                  <Link key={k.id} href={kitchenHref(k.slug)} className="shrink-0 w-64 rounded-3xl bg-white border border-slate-200/70 p-5 hover:border-[#12865F]/50 hover:shadow-[0_24px_50px_-28px_rgba(12,74,56,0.4)] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
                    <span className="w-12 h-12 rounded-2xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center mb-3"><Store size={22} /></span>
                    <p className="font-extrabold text-[#0D1B1E] truncate">{k.name}</p>
                    <p className="text-sm text-slate-500 truncate">{k.locality ?? "Nearby"}</p>
                    <p className="text-xs font-bold text-[#12865F] mt-3">{k.mealCount} fit meals · avg {Math.round(k.avgProteinG)}g protein</p>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}

      {/* All fit meals */}
      <section aria-label="All Bhoj Fit meals">
        <h2 className="text-2xl font-extrabold text-[#0D1B1E] mb-4">All Bhoj Fit meals</h2>
        <div className="flex flex-wrap gap-2 mb-3" role="radiogroup" aria-label="Goal">
          {GOALS.map((g) => (
            <button key={g.key} type="button" role="radio" aria-checked={goal === g.key} onClick={() => setGoal(g.key)} className={`h-11 px-5 rounded-full text-sm font-bold border-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${goal === g.key ? "bg-[#12865F] border-[#12865F] text-white" : "bg-white border-slate-200 text-slate-700 hover:border-[#12865F]"}`}>
              {g.label}<span className="hidden sm:inline font-medium opacity-70"> · {g.hint}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 mb-6">
          {([["highProtein", "30g+ protein", Beef], ["lowCal", "Under 400 kcal", Flame], ["vegOnly", "Veg only", Leaf], ["openNow", "Open now", Store]] as const).map(([key, label, Icon]) => (
            <button key={key} type="button" aria-pressed={filters[key]} onClick={() => setFilters((f) => ({ ...f, [key]: !f[key] }))} className={`inline-flex items-center gap-1.5 h-10 px-4 rounded-full text-sm font-bold border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${filters[key] ? "bg-[#EEFBF4] border-[#12865F] text-[#0C4A38]" : "bg-white border-slate-200 text-slate-600 hover:border-[#12865F]"}`}><Icon size={15} /> {label}</button>
          ))}
        </div>
        {feed.loading ? <SkeletonGrid /> : feed.error && !feed.items.length ? <ErrorState message={feed.error} onRetry={feed.reload} /> : !feed.items.length ? (
          <div className="rounded-3xl bg-white border border-slate-200/70 p-10 text-center"><p className="font-extrabold text-xl text-[#0D1B1E]">No meals match yet</p><p className="text-slate-500 mt-1">Try removing a filter or picking another goal.</p></div>
        ) : (
          <>
            <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">{feed.items.map((m) => <MealTile key={m.id} meal={m} />)}</div>
            <LoadMore hasMore={feed.hasMore} loading={feed.more} onClick={() => void feed.loadMore()} />
          </>
        )}
      </section>

      {editing ? <TargetDialog initial={profile} onClose={() => setEditing(false)} onSave={saveProfile} /> : null}
    </div>
  );
}

function Macro({ label, value, unit, color }: { label: string; value: number; unit: string; color: string }) {
  return (
    <div className="rounded-2xl bg-white/12 border border-white/15 p-3.5">
      <p className="text-xs font-bold text-white/70 flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: color }} />{label}</p>
      <p className="text-2xl font-extrabold">{value}<span className="text-sm font-bold text-white/70 ml-1">{unit}</span></p>
    </div>
  );
}

function Rail({ title, subtitle, loading, meals }: { title: string; subtitle: string; loading: boolean; meals?: MealCard[] }) {
  if (!loading && !meals?.length) return null;
  return (
    <section aria-label={title}>
      <h2 className="text-2xl font-extrabold text-[#0D1B1E]">{title}</h2>
      <p className="text-slate-500 mb-4">{subtitle}</p>
      <div className="flex gap-4 overflow-x-auto pb-3 -mx-1 px-1">
        {loading ? Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="shrink-0 w-64 h-72" />) : meals?.map((m) => <div key={m.id} className="shrink-0 w-64"><MealTile meal={m} /></div>)}
      </div>
    </section>
  );
}

function TargetDialog({ initial, onClose, onSave }: { initial: FitProfile | null; onClose: () => void; onSave: (p: FitProfile) => void }) {
  const [sex, setSex] = useState<Sex>(initial?.sex ?? "MALE");
  const [age, setAge] = useState(String(initial?.age ?? 25));
  const [height, setHeight] = useState(String(initial?.heightCm ?? 170));
  const [weight, setWeight] = useState(String(initial?.weightKg ?? 70));
  const [activity, setActivity] = useState<Activity>(initial?.activity ?? "MODERATE");
  const [goal, setGoal] = useState<FitGoal>(initial?.goal && initial.goal !== "ALL" ? initial.goal : "BALANCED");

  const parsed = { age: Number(age), heightCm: Number(height), weightKg: Number(weight) };
  const valid = parsed.age >= 14 && parsed.age <= 90 && parsed.heightCm >= 120 && parsed.heightCm <= 230 && parsed.weightKg >= 30 && parsed.weightKg <= 250;
  const profile: FitProfile = { sex, activity, goal, ...parsed };
  const preview = valid ? calcTargets(profile) : null;

  const seg = <T extends string>(opts: Array<{ key: T; label: string }>, value: T, set: (v: T) => void, label: string) => (
    <div className="flex gap-2 flex-wrap" role="radiogroup" aria-label={label}>
      {opts.map((o) => <button key={o.key} type="button" role="radio" aria-checked={value === o.key} onClick={() => set(o.key)} className={`h-11 px-5 rounded-full text-sm font-bold border-2 transition-colors ${value === o.key ? "bg-[#12865F] border-[#12865F] text-white" : "bg-white border-slate-200 text-slate-700 hover:border-[#12865F]"}`}>{o.label}</button>)}
    </div>
  );
  const num = (id: string, label: string, v: string, set: (s: string) => void, unit: string) => (
    <Field id={id} label={`${label} (${unit})`}><input id={id} inputMode="numeric" value={v} onChange={(e) => set(e.target.value.replace(/\D/g, "").slice(0, 3))} className={inputCls} /></Field>
  );

  return (
    <Modal title="Your daily target" onClose={onClose}>
      <p className="text-sm text-slate-500 mb-5">We calculate calories and protein for you. A starting point, not medical advice.</p>
      <div className="flex flex-col gap-5">
        <div><span className="block text-sm font-bold text-slate-700 mb-2">Sex</span>{seg([{ key: "MALE" as Sex, label: "Male" }, { key: "FEMALE" as Sex, label: "Female" }], sex, setSex, "Sex")}</div>
        <div className="grid grid-cols-3 gap-3">{num("ft-age", "Age", age, setAge, "yrs")}{num("ft-h", "Height", height, setHeight, "cm")}{num("ft-w", "Weight", weight, setWeight, "kg")}</div>
        <div><span className="block text-sm font-bold text-slate-700 mb-2">Activity</span>{seg(ACTIVITIES.map((a) => ({ key: a.key, label: a.label })), activity, setActivity, "Activity")}<p className="text-xs text-slate-400 mt-1.5">{ACTIVITIES.find((a) => a.key === activity)?.hint}</p></div>
        <div><span className="block text-sm font-bold text-slate-700 mb-2">Goal</span>{seg(GOALS.filter((g) => g.key !== "ALL").map((g) => ({ key: g.key, label: g.label })), goal, setGoal, "Goal")}</div>
        <div className="rounded-2xl bg-[#EEFBF4] p-4 text-[#0C4A38]" aria-live="polite">
          {preview ? <p className="font-extrabold">{preview.kcal} kcal · {preview.proteinG}g protein · {preview.carbsG}g carbs · {preview.fatG}g fat</p> : <p className="font-semibold">Enter valid age, height and weight to see your target.</p>}
        </div>
      </div>
      <div className="flex gap-3 justify-end mt-6"><GhostBtn onClick={onClose}>Cancel</GhostBtn><PrimaryBtn disabled={!valid} onClick={() => onSave(profile)}>Save target</PrimaryBtn></div>
    </Modal>
  );
}

/** "Today vs cart" bar: how much of the daily target the current cart covers (same idea as the app's TodayCard). */
function TodayBar({ label, value, target, unit }: { label: string; value: number; target: number; unit: string }) {
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs font-bold text-white/80 mb-1"><span>{label}</span><span>{value} / {target} {unit}</span></div>
      <div className="h-2 rounded-full bg-white/20 overflow-hidden" role="progressbar" aria-label={`${label} in cart`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-[#C6F432]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
