"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Clock, Flame, Hash, Leaf, Play, Search, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { useCustomerAuth } from "../../../lib/CustomerAuthProvider";
import { catalogApi, homeApi, kitchensApi, mealsApi, reelsApi, storiesApi, type MealSortBy } from "../../../lib/browseApi";
import type { FoodType, GoalTag, HomeFeed, KitchenCard, NearbyMealCard, Reel } from "../../../lib/browseTypes";
import {
  EmptyState, ErrorState, Img, InitialsMark, KitchenGridSkeleton, KitchenTile, MealGridSkeleton, MealTile, SectionHeader, Skeleton, useAsync,
} from "../_browse/ui";
import { LoadMore, toggleFav, usePagedMeals } from "../_browse/paged";
import PromoBanners from "../_browse/PromoBanners";
import { StoriesRail, StoriesRailSkeleton, StoryViewer } from "../_browse/Stories";
import OptimizedImage from "../../Components/OptimizedImage";
import { categoryArtUri } from "../../../lib/categoryArtUri";

const GOAL_LABELS: Record<GoalTag, string> = {
  HIGH_PROTEIN: "High protein",
  LOW_CALORIE: "Low calorie",
  WEIGHT_LOSS: "Weight loss",
  MUSCLE_GAIN: "Muscle gain",
  HEALTHY_LIFESTYLE: "Healthy lifestyle",
};

const SORTS: { key: MealSortBy; label: string }[] = [
  { key: "recommended", label: "Recommended" },
  { key: "rating", label: "Top rated" },
  { key: "price_low", label: "Price: low to high" },
  { key: "price_high", label: "Price: high to low" },
  { key: "newest", label: "Newest" },
];

const HISTORY_KEY = "fb_search_history";
const HISTORY_MAX = 8; // same cap as the app's useSearchHistory

/** Local, per-browser search history: most recent first, capped at 8 terms (min 2 chars), like the app. */
function useSearchHistory() {
  const [history, setHistory] = useState<string[]>([]);
  useEffect(() => {
    void Promise.resolve().then(() => {
      try {
        setHistory(JSON.parse(window.localStorage.getItem(HISTORY_KEY) ?? "[]") as string[]);
      } catch { /* ignore corrupt data */ }
    });
  }, []);
  const save = (next: string[]) => {
    setHistory(next);
    try { window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch { /* storage full or blocked */ }
  };
  return {
    history,
    addTerm: (term: string) => {
      const t = term.trim();
      if (t.length < 2) return;
      let cur: string[] = history;
      try { cur = JSON.parse(window.localStorage.getItem(HISTORY_KEY) ?? "[]") as string[]; } catch { /* use state */ }
      save([t, ...cur.filter((h) => h.toLowerCase() !== t.toLowerCase())].slice(0, HISTORY_MAX));
    },
    removeTerm: (term: string) => save(history.filter((h) => h !== term)),
    clearAll: () => save([]),
  };
}

function HeroSearch({ initial, greeting }: { initial: string; greeting?: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const { data: sugg } = useAsync(() => homeApi.searchSuggestions(), "sugg");
  const { history, addTerm, removeTerm, clearAll } = useSearchHistory();
  const kitchensForHero = useAsync(() => kitchensApi.list({ sortBy: "recommended", limit: 8 }), "hero-k");
  const go = (text: string) => {
    addTerm(text);
    router.push(text.trim() ? `/explore?q=${encodeURIComponent(text.trim())}` : "/explore");
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    go(q);
  };
  const collage = useMemo(() => (kitchensForHero.data?.items ?? []).map((k) => k.coverImage).filter((x): x is string => !!x).slice(0, 3), [kitchensForHero.data]);
  return (
    <div className="fb-bleed relative overflow-hidden bg-[linear-gradient(150deg,#2BBE82_0%,#12865F_45%,#0C4A38_100%)] text-white -mt-5 lg:-mt-8 mb-2">
      <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-white/10 blur-3xl" aria-hidden />
      <div className="absolute -left-20 bottom-0 w-72 h-72 rounded-full bg-[#FFC21A]/10 blur-3xl" aria-hidden />
      <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 lg:py-14 grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[1.15fr_1fr] gap-8 items-center">
        <div className="min-w-0">
          <p className="text-sm font-bold text-white/85 flex items-center gap-1.5"><Sparkles size={15} />{greeting || "What are you craving today?"}</p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-[1.1] mt-2 max-w-xl">Fresh food from verified kitchens near you</h1>
          <form onSubmit={submit} role="search" className="mt-6 max-w-xl">
            <label htmlFor="explore-q" className="sr-only">Search dishes, kitchens and hashtags</label>
            <div className="flex items-center h-14 rounded-full bg-white text-[#0D1B1E] shadow-[0_20px_40px_-20px_rgba(0,0,0,0.5)] focus-within:ring-4 focus-within:ring-white/30">
              <Search size={20} className="ml-4 sm:ml-5 text-slate-400 shrink-0" />
              <input id="explore-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search dishes, kitchens, cuisines" className="flex-1 min-w-0 bg-transparent px-3 text-[15px] font-semibold outline-none placeholder:text-slate-400 placeholder:font-medium" />
              {q ? (
                <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="p-2 text-slate-400 hover:text-slate-700"><X size={18} /></button>
              ) : null}
              <button type="submit" className="mr-1.5 h-11 px-5 sm:px-6 rounded-full bg-[#12865F] text-white font-extrabold hover:bg-[#0C4A38] active:scale-95 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0C4A38]">Search</button>
            </div>
          </form>
          {history.length ? (
            <div className="mt-4 flex flex-wrap gap-2 items-center">
              <span className="text-xs font-bold text-white/70 flex items-center gap-1"><Clock size={13} />Recent</span>
              {history.slice(0, 4).map((t) => (
                <span key={t} className="inline-flex items-center h-8 rounded-full bg-white/15 text-xs font-bold">
                  <button type="button" onClick={() => go(t)} className="pl-3 pr-1.5 h-full hover:text-white/80">{t}</button>
                  <button type="button" aria-label={`Remove ${t} from recent searches`} onClick={() => removeTerm(t)} className="pr-2 pl-0.5 h-full text-white/70 hover:text-white"><X size={12} /></button>
                </span>
              ))}
              <button type="button" onClick={clearAll} className="text-xs font-bold text-white/70 hover:text-white underline">Clear all</button>
            </div>
          ) : null}
          {sugg?.trendingSearches?.length ? (
            <div className="mt-4 -mx-4 px-4 sm:mx-0 sm:px-0 fb-rail !gap-2 sm:flex-wrap sm:overflow-visible items-center">
              <span className="text-xs font-bold text-white/70 flex items-center gap-1 shrink-0"><Flame size={13} />Trending</span>
              {Array.from(new Set(sugg.trendingSearches)).slice(0, 5).map((t) => (
                <button key={t} type="button" onClick={() => go(t)} className="h-8 px-3 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold whitespace-nowrap">{t}</button>
              ))}
            </div>
          ) : null}
        </div>
        <div className="hidden lg:grid grid-cols-2 grid-rows-2 gap-3 h-[320px]" aria-hidden>
          {[0, 1, 2].map((i) => (
            <div key={i} className={`relative overflow-hidden rounded-[1.75rem] bg-white/10 ring-1 ring-white/20 ${i === 0 ? "row-span-2" : ""}`}>
              {collage[i] ? (
                <OptimizedImage src={collage[i]} alt="" sizes="(min-width:1024px) 220px, 30vw" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-white/30"><Leaf size={44} /></div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={`h-10 px-4 shrink-0 rounded-full text-sm font-bold border transition-colors ${active ? "bg-[#12865F] text-white border-[#12865F]" : "bg-white text-slate-700 border-slate-200 hover:border-[#12865F] hover:text-[#12865F]"}`}>
      {children}
    </button>
  );
}

function ReelThumb({ reel }: { reel: Reel }) {
  return (
    <Link href={`/feed?reel=${reel.id}`} className="group relative shrink-0 w-[150px] sm:w-[170px] aspect-[9/16] rounded-2xl overflow-hidden bg-slate-200 block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
      <Img src={reel.thumbnailUrl} alt={reel.caption ?? ""} sizes="(min-width:1024px) 220px, 45vw" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 motion-reduce:transition-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
      <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/40 text-white flex items-center justify-center"><Play size={13} className="fill-white" /></span>
      <div className="absolute bottom-2 inset-x-2 text-white">
        <p className="text-xs font-extrabold truncate">{reel.kitchen.name}</p>
        <p className="text-[11px] text-white/80 truncate">{reel.stats.viewsLabel} views</p>
      </div>
    </Link>
  );
}

const SEARCH_SORTS: { key: MealSortBy; label: string }[] = [
  { key: "recommended", label: "Recommended" },
  { key: "rating", label: "Top rated" },
  { key: "protein_high", label: "Most protein" },
  { key: "calories_low", label: "Fewest calories" },
  { key: "price_low", label: "Price: low to high" },
  { key: "price_high", label: "Price: high to low" },
];
const PRICE_RANGES: { label: string; range: { minPrice?: number; maxPrice?: number } }[] = [
  { label: "Under ₹150", range: { maxPrice: 150 } },
  { label: "₹150 – 300", range: { minPrice: 150, maxPrice: 300 } },
  { label: "₹300 – 500", range: { minPrice: 300, maxPrice: 500 } },
  { label: "Above ₹500", range: { minPrice: 500 } },
];
const FOOD_TYPES: { key: FoodType; label: string }[] = [
  { key: "VEG", label: "Veg" },
  { key: "NON_VEG", label: "Non-Veg" },
  { key: "EGG", label: "Egg" },
];

function FilterRow({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm font-extrabold mb-2">{title}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function SearchResults({ q }: { q: string }) {
  const [sortBy, setSortBy] = useState<MealSortBy>("recommended");
  const [foodTypes, setFoodTypes] = useState<FoodType[]>([]);
  const [price, setPrice] = useState<{ minPrice?: number; maxPrice?: number }>({});
  const [minProtein, setMinProtein] = useState<number | undefined>();
  const [maxCalories, setMaxCalories] = useState<number | undefined>();
  const [goals, setGoals] = useState<GoalTag[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const meals = usePagedMeals({
    q, sortBy,
    foodTypes: foodTypes.length ? foodTypes : undefined,
    ...price,
    minProtein, maxCalories,
    goalTags: goals.length ? goals : undefined,
  });
  const filterCount = foodTypes.length + (price.minPrice != null || price.maxPrice != null ? 1 : 0) + (minProtein ? 1 : 0) + (maxCalories ? 1 : 0) + goals.length + (sortBy !== "recommended" ? 1 : 0);
  const reset = () => { setSortBy("recommended"); setFoodTypes([]); setPrice({}); setMinProtein(undefined); setMaxCalories(undefined); setGoals([]); };
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const kitchens = useAsync(() => kitchensApi.list({ q, limit: 12 }), `k:${q}`);
  const reels = useAsync(() => reelsApi.feed({ q, limit: 12 }), `r:${q}`);
  const noKitchens = !kitchens.loading && !kitchens.error && (kitchens.data?.items.length ?? 0) === 0;
  const noReels = !reels.loading && !reels.error && (reels.data?.items.length ?? 0) === 0;
  const noMeals = !meals.loading && !meals.error && meals.items.length === 0;

  return (
    <div className="space-y-10 lg:space-y-14 mt-8">
      <div className="flex items-center gap-3 flex-wrap">
        <h2 className="text-xl font-extrabold">Results for &ldquo;{q}&rdquo;</h2>
        <Link href="/explore" className="text-sm font-bold text-[#12865F] hover:underline">Clear search</Link>
      </div>

      <section aria-label="Kitchens">
        <SectionHeader title="Kitchens" />
        {kitchens.loading ? <KitchenGridSkeleton /> : kitchens.error ? <ErrorState message={kitchens.error} onRetry={kitchens.reload} /> : noKitchens ? <p className="text-sm text-slate-500">No kitchens match this search.</p> : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">{kitchens.data?.items.map((k) => <KitchenTile key={k.id} kitchen={k} />)}</div>
        )}
      </section>

      <section aria-label="Dishes">
        <SectionHeader title="Dishes" action={
          <button type="button" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} className="h-10 px-4 rounded-full border border-slate-200 bg-white text-sm font-bold inline-flex items-center gap-2 hover:border-[#12865F]">
            <SlidersHorizontal size={15} /> Filter &amp; sort{filterCount ? ` (${filterCount})` : ""}
          </button>
        } />
        {showFilters ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 mb-5 grid gap-4" aria-label="Find your meal">
            <FilterRow title="Sort by">
              {SEARCH_SORTS.map((o) => <Chip key={o.key} active={sortBy === o.key} onClick={() => setSortBy(o.key)}>{o.label}</Chip>)}
            </FilterRow>
            <FilterRow title="Price">
              {PRICE_RANGES.map((o) => <Chip key={o.label} active={price.minPrice === o.range.minPrice && price.maxPrice === o.range.maxPrice} onClick={() => setPrice(price.minPrice === o.range.minPrice && price.maxPrice === o.range.maxPrice ? {} : o.range)}>{o.label}</Chip>)}
            </FilterRow>
            <FilterRow title="Food type">
              {FOOD_TYPES.map((o) => <Chip key={o.key} active={foodTypes.includes(o.key)} onClick={() => setFoodTypes(toggle(foodTypes, o.key))}>{o.label}</Chip>)}
            </FilterRow>
            <FilterRow title="Protein">
              {[20, 30, 40].map((v) => <Chip key={v} active={minProtein === v} onClick={() => setMinProtein(minProtein === v ? undefined : v)}>{v}g+</Chip>)}
            </FilterRow>
            <FilterRow title="Calories">
              {[300, 400, 500].map((v) => <Chip key={v} active={maxCalories === v} onClick={() => setMaxCalories(maxCalories === v ? undefined : v)}>Under {v} kcal</Chip>)}
            </FilterRow>
            <FilterRow title="Health goals">
              {(Object.keys(GOAL_LABELS) as GoalTag[]).map((g) => <Chip key={g} active={goals.includes(g)} onClick={() => setGoals(toggle(goals, g))}>{GOAL_LABELS[g]}</Chip>)}
            </FilterRow>
            <div className="flex items-center justify-between gap-3">
              <button type="button" onClick={reset} className="text-sm font-extrabold text-slate-500 hover:text-[#12865F]">Reset all</button>
              <span className="text-sm font-bold text-slate-500">{meals.loading ? "Searching…" : `${meals.items.length}${meals.hasNext ? "+" : ""} ${meals.items.length === 1 ? "result" : "results"}`}</span>
            </div>
          </div>
        ) : null}
        {meals.error && meals.items.length === 0 ? <ErrorState message={meals.error} onRetry={meals.retry} /> : meals.loading && meals.items.length === 0 ? <MealGridSkeleton /> : noMeals ? (
          <EmptyState title={`No results for "${q}"`} hint={filterCount ? "Try removing a filter, or search for a cuisine like thali, biryani or paratha." : "Try a different spelling, or search for a cuisine like thali, biryani or paratha."} action={filterCount ? <button type="button" onClick={reset} className="h-10 px-5 rounded-full bg-[#12865F] text-white text-sm font-extrabold">Reset filters</button> : undefined} />
        ) : (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">{meals.items.map((m) => <MealTile key={m.id} meal={m} onFavorite={(x) => toggleFav(x, meals.setFav)} />)}</div>
            {meals.hasNext ? <LoadMore loading={meals.loading} onClick={meals.loadMore} /> : null}
          </>
        )}
      </section>

      <section aria-label="Reels">
        <SectionHeader title="Reels and hashtags" action={<Link href={`/feed?q=${encodeURIComponent(q)}`} className="text-sm font-bold text-[#12865F] inline-flex items-center gap-1 hover:underline">Open in Food Feed <ArrowRight size={14} /></Link>} />
        {reels.loading ? <div className="flex gap-3 overflow-hidden">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="w-[170px] aspect-[9/16] shrink-0 rounded-2xl" />)}</div> : reels.error ? <ErrorState message={reels.error} onRetry={reels.reload} /> : noReels ? <p className="text-sm text-slate-500 flex items-center gap-1"><Hash size={14} />No reels match this search.</p> : (
          <div className="fb-rail !gap-3 pb-2 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">{reels.data?.items.map((r) => <ReelThumb key={r.id} reel={r} />)}</div>
        )}
      </section>
    </div>
  );
}

function Discover({ home }: { home: { data: HomeFeed | null; loading: boolean } }) {
  const { user } = useCustomerAuth();
  const [cuisine, setCuisine] = useState<string | undefined>();
  const [goal, setGoal] = useState<GoalTag | undefined>();
  const [sortBy, setSortBy] = useState<MealSortBy>("recommended");
  const [storyIndex, setStoryIndex] = useState<number | null>(null);

  const cuisines = useAsync(() => catalogApi.cuisines(), "cuisines");
  const city = user?.city ?? undefined;
  // Banners ride along on /home/feed; only if an older backend omits them do we ask /home/banners (and a failure just hides the block).
  const feedHasBanners = Array.isArray(home.data?.banners);
  const needFallback = !home.loading && !feedHasBanners;
  const fbTop = useAsync(() => homeApi.banners("HOME_TOP", city), `bt:${city ?? ""}`, needFallback);
  const fbMid = useAsync(() => homeApi.banners("HOME_MID", city), `bm:${city ?? ""}`, needFallback);
  const topBanners = feedHasBanners ? home.data?.banners?.filter((b) => b.placement === "HOME_TOP") : fbTop.data;
  const midBanners = feedHasBanners ? home.data?.banners?.filter((b) => b.placement === "HOME_MID") : fbMid.data;
  const stories = useAsync(() => storiesApi.feed(city), `stories:${city ?? ""}`);
  const featured = useAsync(() => kitchensApi.list({ sortBy: "recommended", limit: 8, city }), `feat:${city ?? ""}`);
  const lat = user?.latitude;
  const lng = user?.longitude;
  const nearby = useAsync(
    () => mealsApi.trendingNearby({ lat: lat as number, lng: lng as number, limit: 8 }),
    `near:${lat}:${lng}`,
    lat != null && lng != null,
  );
  const feedParams = useMemo(() => ({ cuisine, goalTags: goal ? [goal] : undefined, sortBy }), [cuisine, goal, sortBy]);
  const meals = usePagedMeals(feedParams);

  const storyGroups = stories.data ?? [];
  const nearbyItems: NearbyMealCard[] = nearby.data?.items ?? [];

  return (
    <div className="space-y-10 lg:space-y-14 mt-8">
      <PromoBanners banners={topBanners} label="Offers" />
      {stories.loading ? <StoriesRailSkeleton /> : storyGroups.length ? <StoriesRail groups={storyGroups} onOpen={setStoryIndex} /> : null}
      {storyIndex !== null ? <StoryViewer groups={storyGroups} startIndex={storyIndex} onClose={() => setStoryIndex(null)} /> : null}

      {(home.data?.categories?.length ?? 0) > 0 || home.loading ? (
        <section aria-label="Categories">
          <SectionHeader title="Browse by meal" subtitle="Breakfast, lunch, dinner and more" />
          {home.loading ? (
            <div className="flex gap-3 overflow-hidden">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="aspect-square w-[118px] sm:w-[150px] shrink-0 rounded-3xl" />)}</div>
          ) : (
            <div className="fb-rail !gap-3 sm:!gap-4 pb-2 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 lg:grid lg:grid-cols-4 xl:grid-cols-6">
              {home.data?.categories.map((c) => (
                <Link key={c.id} href={`/category/${c.slug}`} className="group block w-[118px] sm:w-[150px] lg:w-auto shrink-0 rounded-3xl text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] active:scale-[0.98] transition-transform motion-reduce:transition-none">
                  <span className="relative block aspect-square overflow-hidden rounded-3xl bg-slate-100 transition-all group-hover:-translate-y-0.5 group-hover:shadow-[0_20px_40px_-24px_rgba(12,74,56,0.6)] motion-reduce:transition-none">
                    <Img src={c.iconUrl || categoryArtUri(c.slug)} alt="" sizes="(min-width:1024px) 190px, 150px" fallback={<InitialsMark name={c.name} className="text-4xl" />} className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 motion-reduce:transition-none" />
                  </span>
                  <span className="mt-2 block text-[14px] font-extrabold leading-tight text-[#0C4A38]">{c.name}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {nearbyItems.length > 0 ? (
        <section aria-label="Trending near you">
          <SectionHeader title="Trending near you" subtitle="Most ordered from kitchens around you" />
          <div className="fb-rail pb-3 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
            {nearbyItems.map((m) => (
              <div key={m.id} className="w-[270px] sm:w-[290px] shrink-0">
                <MealTile meal={m} variant="card" />
                <p className="text-xs font-bold text-[#12865F] mt-1.5 px-2">{m.distanceLabel}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section aria-label="Featured kitchens">
        <SectionHeader title="Featured kitchens" subtitle="Verified in person by our team" />
        {featured.loading ? <KitchenGridSkeleton /> : featured.error ? <ErrorState message={featured.error} onRetry={featured.reload} /> : (featured.data?.items.length ?? 0) === 0 ? (
          <EmptyState title="No kitchens in your area yet" hint="We are adding new verified kitchens every week. Check back soon." />
        ) : (
          <div className="fb-rail !gap-4 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 sm:gap-5 sm:overflow-visible">{featured.data?.items.slice(0, 8).map((k: KitchenCard) => <div key={k.id} className="w-[260px] sm:w-auto"><KitchenTile kitchen={k} /></div>)}</div>
        )}
      </section>

      <PromoBanners banners={midBanners} label="More offers" />

      {(home.data?.trendingReels?.length ?? 0) > 0 ? (
        <section aria-label="Trending reels">
          <SectionHeader title="Trending reels" action={<Link href="/feed" className="text-sm font-bold text-[#12865F] inline-flex items-center gap-1 hover:underline">Open Food Feed <ArrowRight size={14} /></Link>} />
          <div className="fb-rail !gap-3 pb-2 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">{home.data?.trendingReels.map((r) => <ReelThumb key={r.id} reel={r} />)}</div>
        </section>
      ) : null}

      <section aria-label="Dishes for you">
        <SectionHeader title="Dishes for you" subtitle="Fresh from kitchens you can order from today" />
        <div className="fb-rail !gap-2 pb-3 -mx-4 px-4 sm:mx-0 sm:px-0" role="group" aria-label="Filter by cuisine">
          <Chip active={!cuisine} onClick={() => setCuisine(undefined)}>All cuisines</Chip>
          {cuisines.data?.map((c) => (
            <Chip key={c.id} active={cuisine === c.slug} onClick={() => setCuisine(cuisine === c.slug ? undefined : c.slug)}>{c.name}</Chip>
          ))}
        </div>
        <div className="fb-rail !gap-2 sm:flex-wrap sm:overflow-visible items-center mb-5 -mx-4 px-4 sm:mx-0 sm:px-0">
          {(home.data?.goalTags ?? []).map((g) => (
            <Chip key={g.key} active={goal === g.key} onClick={() => setGoal(goal === g.key ? undefined : g.key)}>{g.label || GOAL_LABELS[g.key]}</Chip>
          ))}
          <label className="ml-auto flex items-center gap-2 text-sm font-bold text-slate-600">
            Sort
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as MealSortBy)} className="h-10 rounded-full border border-slate-200 bg-white px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-[#12865F]">
              {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </label>
        </div>
        {meals.error && meals.items.length === 0 ? <ErrorState message={meals.error} onRetry={meals.retry} /> : meals.loading && meals.items.length === 0 ? <MealGridSkeleton /> : meals.items.length === 0 ? (
          <EmptyState title="No dishes match these filters" hint="Remove a filter to see more dishes." action={<button type="button" onClick={() => { setCuisine(undefined); setGoal(undefined); }} className="h-10 px-5 rounded-full bg-[#12865F] text-white text-sm font-extrabold">Clear filters</button>} />
        ) : (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">{meals.items.map((m) => <MealTile key={m.id} meal={m} onFavorite={(x) => toggleFav(x, meals.setFav)} />)}</div>
            {meals.hasNext ? <LoadMore loading={meals.loading} onClick={meals.loadMore} /> : null}
          </>
        )}
      </section>
    </div>
  );
}

export default function ExploreClient() {
  const params = useSearchParams();
  const q = (params.get("q") ?? "").trim();
  const home = useAsync(() => homeApi.feed(), "home");
  return (
    <div className="fb-rise">
      <HeroSearch key={`hero:${q}`} initial={q} greeting={home.data?.greeting} />
      {q.length > 0 ? <SearchResults key={`results:${q}`} q={q} /> : <Discover home={home} />}
    </div>
  );
}
