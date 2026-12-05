"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Flame, Hash, Play, Search, Sparkles, X } from "lucide-react";
import { useCustomerAuth } from "../../../lib/CustomerAuthProvider";
import { catalogApi, homeApi, kitchensApi, mealsApi, reelsApi, storiesApi, type MealSortBy } from "../../../lib/browseApi";
import type { GoalTag, KitchenCard, NearbyMealCard, Reel } from "../../../lib/browseTypes";
import {
  EmptyState, ErrorState, Img, KitchenGridSkeleton, KitchenTile, MealGridSkeleton, MealTile, SectionHeader, Skeleton, useAsync,
} from "../_browse/ui";
import { LoadMore, toggleFav, usePagedMeals } from "../_browse/paged";
import PromoBanners from "../_browse/PromoBanners";
import { StoriesRail, StoriesRailSkeleton, StoryViewer } from "../_browse/Stories";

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

function HeroSearch({ initial, greeting }: { initial: string; greeting?: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const { data: sugg } = useAsync(() => homeApi.searchSuggestions(), "sugg");
  const go = (text: string) => router.push(text.trim() ? `/explore?q=${encodeURIComponent(text.trim())}` : "/explore");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    go(q);
  };
  return (
    <div className="relative overflow-hidden rounded-[2rem] bg-[linear-gradient(150deg,#2BBE82_0%,#12865F_45%,#0C4A38_100%)] text-white px-6 py-8 lg:px-12 lg:py-12">
      <div className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-white/10 blur-2xl" aria-hidden />
      <p className="text-sm font-bold text-white/80 flex items-center gap-1.5"><Sparkles size={15} />{greeting || "What are you craving today?"}</p>
      <h1 className="text-3xl lg:text-5xl font-extrabold leading-tight mt-2 max-w-2xl">Home-cooked food from verified kitchens near you</h1>
      <form onSubmit={submit} role="search" className="mt-6 max-w-2xl">
        <label htmlFor="explore-q" className="sr-only">Search dishes, kitchens and hashtags</label>
        <div className="flex items-center h-14 rounded-full bg-white text-[#0D1B1E] shadow-[0_20px_40px_-20px_rgba(0,0,0,0.5)] focus-within:ring-4 focus-within:ring-white/30">
          <Search size={20} className="ml-5 text-slate-400 shrink-0" />
          <input id="explore-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search dishes, kitchens, hashtags" className="flex-1 min-w-0 bg-transparent px-3 font-semibold outline-none placeholder:text-slate-400 placeholder:font-medium" />
          {q ? (
            <button type="button" aria-label="Clear" onClick={() => setQ("")} className="p-2 text-slate-400 hover:text-slate-700"><X size={18} /></button>
          ) : null}
          <button type="submit" className="mr-1.5 h-11 px-6 rounded-full bg-[#12865F] text-white font-extrabold hover:bg-[#0C4A38]">Search</button>
        </div>
      </form>
      {sugg?.trendingSearches?.length ? (
        <div className="mt-4 flex flex-wrap gap-2 items-center">
          <span className="text-xs font-bold text-white/70 flex items-center gap-1"><Flame size={13} />Trending</span>
          {sugg.trendingSearches.slice(0, 6).map((t) => (
            <button key={t} type="button" onClick={() => go(t)} className="h-8 px-3 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold">{t}</button>
          ))}
        </div>
      ) : null}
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
    <Link href={`/feed?reel=${reel.id}`} className="group relative shrink-0 w-[170px] aspect-[9/16] rounded-2xl overflow-hidden bg-slate-200 block">
      <Img src={reel.thumbnailUrl} alt={reel.caption ?? ""} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
      <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/40 text-white flex items-center justify-center"><Play size={13} className="fill-white" /></span>
      <div className="absolute bottom-2 inset-x-2 text-white">
        <p className="text-xs font-extrabold truncate">{reel.kitchen.name}</p>
        <p className="text-[11px] text-white/80 truncate">{reel.stats.viewsLabel} views</p>
      </div>
    </Link>
  );
}

function SearchResults({ q }: { q: string }) {
  const meals = usePagedMeals({ q, sortBy: "recommended" });
  const kitchens = useAsync(() => kitchensApi.list({ q, limit: 12 }), `k:${q}`);
  const reels = useAsync(() => reelsApi.feed({ q, limit: 12 }), `r:${q}`);
  const noKitchens = !kitchens.loading && !kitchens.error && (kitchens.data?.items.length ?? 0) === 0;
  const noReels = !reels.loading && !reels.error && (reels.data?.items.length ?? 0) === 0;
  const noMeals = !meals.loading && !meals.error && meals.items.length === 0;

  return (
    <div className="space-y-10 mt-8">
      <div className="flex items-center gap-3 flex-wrap">
        <h2 className="text-xl font-extrabold">Results for &ldquo;{q}&rdquo;</h2>
        <Link href="/explore" className="text-sm font-bold text-[#12865F] hover:underline">Clear search</Link>
      </div>

      <section aria-label="Kitchens">
        <SectionHeader title="Kitchens" />
        {kitchens.loading ? <KitchenGridSkeleton /> : kitchens.error ? <ErrorState message={kitchens.error} onRetry={kitchens.reload} /> : noKitchens ? <p className="text-sm text-slate-500">No kitchens match this search.</p> : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">{kitchens.data?.items.map((k) => <KitchenTile key={k.id} kitchen={k} />)}</div>
        )}
      </section>

      <section aria-label="Dishes">
        <SectionHeader title="Dishes" />
        {meals.error && meals.items.length === 0 ? <ErrorState message={meals.error} onRetry={meals.retry} /> : meals.loading && meals.items.length === 0 ? <MealGridSkeleton /> : noMeals ? (
          <EmptyState title="No dishes found" hint="Try a different spelling, or search for a cuisine like thali, biryani or paratha." />
        ) : (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">{meals.items.map((m) => <MealTile key={m.id} meal={m} onFavorite={(x) => toggleFav(x, meals.setFav)} />)}</div>
            {meals.hasNext ? <LoadMore loading={meals.loading} onClick={meals.loadMore} /> : null}
          </>
        )}
      </section>

      <section aria-label="Reels">
        <SectionHeader title="Reels and hashtags" action={<Link href={`/feed?q=${encodeURIComponent(q)}`} className="text-sm font-bold text-[#12865F] inline-flex items-center gap-1 hover:underline">Open in Food Feed <ArrowRight size={14} /></Link>} />
        {reels.loading ? <div className="flex gap-3 overflow-hidden">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="w-[170px] aspect-[9/16] shrink-0 rounded-2xl" />)}</div> : reels.error ? <ErrorState message={reels.error} onRetry={reels.reload} /> : noReels ? <p className="text-sm text-slate-500 flex items-center gap-1"><Hash size={14} />No reels match this search.</p> : (
          <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none]">{reels.data?.items.map((r) => <ReelThumb key={r.id} reel={r} />)}</div>
        )}
      </section>
    </div>
  );
}

function Discover() {
  const { user } = useCustomerAuth();
  const [cuisine, setCuisine] = useState<string | undefined>();
  const [goal, setGoal] = useState<GoalTag | undefined>();
  const [sortBy, setSortBy] = useState<MealSortBy>("recommended");
  const [storyIndex, setStoryIndex] = useState<number | null>(null);

  const home = useAsync(() => homeApi.feed(), "home");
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
    <div className="space-y-10 mt-8">
      <PromoBanners banners={topBanners} label="Offers" />
      {stories.loading ? <StoriesRailSkeleton /> : storyGroups.length ? <StoriesRail groups={storyGroups} onOpen={setStoryIndex} /> : null}
      {storyIndex !== null ? <StoryViewer groups={storyGroups} startIndex={storyIndex} onClose={() => setStoryIndex(null)} /> : null}

      {(home.data?.categories?.length ?? 0) > 0 || home.loading ? (
        <section aria-label="Categories">
          <SectionHeader title="Browse by meal" subtitle="Breakfast, lunch, dinner and more" />
          {home.loading ? (
            <div className="flex gap-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 w-32 rounded-2xl" />)}</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
              {home.data?.categories.map((c) => (
                <Link key={c.id} href={`/category/${c.slug}`} className="group rounded-2xl bg-white border border-slate-200/70 p-4 flex items-center gap-3 hover:border-[#12865F] hover:shadow-md transition-all">
                  <Img src={c.iconUrl} className="w-11 h-11 rounded-xl object-cover" />
                  <span className="font-extrabold text-sm text-[#0D1B1E] group-hover:text-[#12865F]">{c.name}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {nearbyItems.length > 0 ? (
        <section aria-label="Trending near you">
          <SectionHeader title="Trending near you" subtitle="Most ordered from kitchens around you" />
          <div className="flex gap-4 overflow-x-auto pb-3 [scrollbar-width:none]">
            {nearbyItems.map((m) => (
              <div key={m.id} className="w-[280px] shrink-0">
                <MealTile meal={m} />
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
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">{featured.data?.items.slice(0, 8).map((k: KitchenCard) => <KitchenTile key={k.id} kitchen={k} />)}</div>
        )}
      </section>

      <PromoBanners banners={midBanners} label="More offers" />

      {(home.data?.trendingReels?.length ?? 0) > 0 ? (
        <section aria-label="Trending reels">
          <SectionHeader title="Trending reels" action={<Link href="/feed" className="text-sm font-bold text-[#12865F] inline-flex items-center gap-1 hover:underline">Open Food Feed <ArrowRight size={14} /></Link>} />
          <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none]">{home.data?.trendingReels.map((r) => <ReelThumb key={r.id} reel={r} />)}</div>
        </section>
      ) : null}

      <section aria-label="Dishes for you">
        <SectionHeader title="Dishes for you" subtitle="Fresh from kitchens you can order from today" />
        <div className="flex gap-2 overflow-x-auto pb-3 [scrollbar-width:none]" role="group" aria-label="Filter by cuisine">
          <Chip active={!cuisine} onClick={() => setCuisine(undefined)}>All cuisines</Chip>
          {cuisines.data?.map((c) => (
            <Chip key={c.id} active={cuisine === c.slug} onClick={() => setCuisine(cuisine === c.slug ? undefined : c.slug)}>{c.name}</Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 mb-5">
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
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">{meals.items.map((m) => <MealTile key={m.id} meal={m} onFavorite={(x) => toggleFav(x, meals.setFav)} />)}</div>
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
  const { data: home } = useAsync(() => homeApi.feed(), "home");
  return (
    <div className="fb-rise">
      <HeroSearch key={q} initial={q} greeting={home?.greeting} />
      {q.length > 0 ? <SearchResults key={q} q={q} /> : <Discover />}
    </div>
  );
}
