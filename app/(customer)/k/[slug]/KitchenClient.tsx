"use client";

import { ClosedNotice, KitchenReply } from "../../_browse/KitchenReply";
import { formatDay } from "../../../../lib/timing";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BadgeCheck, ChevronLeft, Clock, Heart, MapPin, Play, ShieldCheck, Star, UserCheck, UserPlus } from "lucide-react";
import { kitchenPlansApi } from "../../../../lib/commerceApi";
import { kitchensApi, mealsApi, reelsApi, storiesApi } from "../../../../lib/browseApi";
import type { KitchenDetail, MealCard } from "../../../../lib/browseTypes";
import { EmptyState, ErrorState, Img, MealGridSkeleton, MealTile, Skeleton, useAsync } from "../../_browse/ui";
import { usePaged } from "../../_browse/paged";
import SubscriptionPlanCard from "../../_commerce/SubscriptionPlanCard";
import { StoriesRail, StoryViewer } from "../../_browse/Stories";

type Tab = "menu" | "reels" | "reviews" | "subscriptions";

function Menu({ kitchenId }: { kitchenId: string }) {
  const { items, loading, error, hasNext, loadMore, retry, update } = usePaged<MealCard>((page) => kitchensApi.menu(kitchenId, { page, limit: 24 }), kitchenId);
  const [activeCat, setActiveCat] = useState<string | null>(null);

  const groups = useMemo(() => {
    const map = new Map<string, MealCard[]>();
    for (const m of items) {
      const k = m.category?.name ?? "Other dishes";
      map.set(k, [...(map.get(k) ?? []), m]);
    }
    return Array.from(map.entries());
  }, [items]);

  const fav = async (m: MealCard) => {
    const set = (v: boolean) => update((l) => l.map((x) => (x.id === m.id ? { ...x, isFavorite: v } : x)));
    set(!m.isFavorite);
    try {
      set((await mealsApi.toggleFavorite(m.id)).isFavorite);
    } catch {
      set(m.isFavorite);
    }
  };

  if (error && items.length === 0) return <ErrorState message={error} onRetry={retry} />;
  if (loading && items.length === 0) return <MealGridSkeleton count={6} />;
  if (items.length === 0) return <EmptyState title="No dishes on the menu yet" hint="This kitchen has not published its menu. Check back soon." />;

  return (
    <div>
      {groups.length > 1 ? (
        <div className="sticky top-[68px] z-10 -mx-3 px-3 sm:-mx-5 sm:px-5 lg:-mx-8 lg:px-8 py-3 bg-[#F3F8F8]/90 backdrop-blur flex gap-2 overflow-x-auto [scrollbar-width:none]" role="navigation" aria-label="Menu categories">
          {groups.map(([name]) => (
            <a key={name} href={`#cat-${encodeURIComponent(name)}`} onClick={() => setActiveCat(name)} className={`h-10 px-4 inline-flex items-center shrink-0 rounded-full text-sm font-bold border transition-colors ${activeCat === name ? "bg-[#12865F] text-white border-[#12865F]" : "bg-white text-slate-700 border-slate-200 hover:border-[#12865F]"}`}>
              {name}
            </a>
          ))}
        </div>
      ) : null}
      <div className="space-y-8 mt-2">
        {groups.map(([name, meals]) => (
          <section key={name} id={`cat-${encodeURIComponent(name)}`} className="scroll-mt-32">
            <h3 className="text-lg font-extrabold mb-3">{name} <span className="text-sm text-slate-400 font-bold">({meals.length})</span></h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">{meals.map((m) => <MealTile key={m.id} meal={m} onFavorite={fav} />)}</div>
          </section>
        ))}
      </div>
      {hasNext ? (
        <div className="flex justify-center mt-6">
          <button type="button" disabled={loading} onClick={loadMore} className="h-12 px-8 rounded-full bg-white border-2 border-[#12865F] text-[#12865F] font-extrabold hover:bg-[#12865F] hover:text-white disabled:opacity-60">{loading ? "Loading..." : "Show more dishes"}</button>
        </div>
      ) : null}
    </div>
  );
}

function KitchenReels({ kitchenId }: { kitchenId: string }) {
  const { data, loading, error, reload } = useAsync(() => reelsApi.feed({ kitchenId, limit: 24 }), `kr:${kitchenId}`);
  if (loading) return <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="aspect-[9/16] rounded-2xl" />)}</div>;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data?.items.length) return <EmptyState title="No reels yet" hint="This kitchen has not posted any reels." />;
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {data.items.map((r) => (
        <Link key={r.id} href={`/feed?reel=${r.id}&kitchen=${kitchenId}`} className="group relative aspect-[9/16] rounded-2xl overflow-hidden bg-slate-200 block">
          <Img src={r.thumbnailUrl} alt={r.caption ?? ""} sizes="(min-width:1024px) 220px, 45vw" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          <span className="absolute bottom-2 left-2 text-white text-xs font-bold flex items-center gap-1"><Play size={12} className="fill-white" />{r.stats.viewsLabel}</span>
        </Link>
      ))}
    </div>
  );
}

function KitchenReviews({ kitchenId }: { kitchenId: string }) {
  const summary = useAsync(() => kitchensApi.reviewSummary(kitchenId), `ks:${kitchenId}`);
  const list = useAsync(() => kitchensApi.reviews(kitchenId, { limit: 10 }), `kl:${kitchenId}`);
  if (list.loading) return <Skeleton className="h-40 w-full" />;
  if (list.error) return <ErrorState message={list.error} onRetry={list.reload} />;
  const s = summary.data;
  return (
    <div className="grid lg:grid-cols-[320px_1fr] gap-6">
      {s && s.total > 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200/70 p-5 h-fit">
          <p className="text-5xl font-extrabold">{s.average.toFixed(1)}</p>
          <p className="text-sm text-slate-500 mb-3">{s.total} reviews</p>
          {s.distribution.map((d) => (
            <div key={d.star} className="flex items-center gap-2 text-xs font-bold text-slate-600 mb-1.5">
              <span className="w-4">{d.star}</span>
              <span className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden"><span className="block h-full bg-[#12865F]" style={{ width: `${d.percent}%` }} /></span>
              <span className="w-8 text-right">{d.count}</span>
            </div>
          ))}
        </div>
      ) : null}
      <div className="space-y-3">
        {!list.data?.items.length ? <EmptyState title="No reviews yet" hint="Reviews appear after customers receive their orders." /> : list.data.items.map((r) => (
          <article key={r.id} className="rounded-2xl bg-white border border-slate-200/70 p-4">
            <div className="flex items-center gap-3 mb-2">
              <span className="w-9 h-9 rounded-full bg-[#EEFBF4] text-[#12865F] font-extrabold flex items-center justify-center text-sm">{r.author.initials}</span>
              <div className="flex-1 min-w-0"><p className="font-bold text-sm truncate">{r.author.name}</p><p className="text-xs text-slate-500">{new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}{r.meal ? ` · ${r.meal.name}` : ""}</p></div>
              <span className="inline-flex items-center gap-1 text-sm font-extrabold"><Star size={14} className="fill-[#FFC21A] text-[#FFC21A]" />{r.rating}</span>
            </div>
            {r.comment ? <p className="text-sm text-slate-700">{r.comment}</p> : null}
            <KitchenReply reply={r.reply} />
          </article>
        ))}
      </div>
    </div>
  );
}

function KitchenPlans({ kitchenId }: { kitchenId: string }) {
  const { data, loading, error, reload } = useAsync(() => kitchenPlansApi.list(kitchenId), `kplans:${kitchenId}`);
  if (loading) return <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72 rounded-3xl" />)}</div>;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data?.length) return <EmptyState title="No subscription plans yet" hint="This kitchen hasn't set up subscription plans yet — check back soon!" action={<Link href={`/subscriptions/new?kitchen=${kitchenId}`} className="inline-flex items-center h-11 px-5 rounded-full bg-[#12865F] text-white font-extrabold text-sm">Set up your own plan</Link>} />;
  return (
    <div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{data.map((p) => <SubscriptionPlanCard key={p.id} plan={p} kitchenId={kitchenId} />)}</div>
      <p className="mt-6 text-sm text-slate-500 font-medium">Want something different? <Link href={`/subscriptions/new?kitchen=${kitchenId}`} className="font-bold text-[#12865F] hover:underline">Set up your own plan</Link></p>
    </div>
  );
}

function Header({ k, onFollow, following, followers, busy }: { k: KitchenDetail; onFollow: () => void; following: boolean; followers: number; busy: boolean }) {
  const address = [k.address?.locality, k.address?.city].filter(Boolean).join(", ");
  return (
    <div className="rounded-[2rem] bg-white border border-slate-200/70 overflow-hidden">
      <div className="h-44 lg:h-60 bg-[linear-gradient(135deg,#2BBE82,#0C4A38)]">
        {k.coverImage ? <Img src={k.coverImage} sizes="100vw" priority className="w-full h-full object-cover" /> : null}
      </div>
      <div className="px-5 lg:px-8 pb-6">
        <div className="flex flex-wrap items-end gap-4 -mt-10">
          <Img src={k.logoUrl} alt={k.name} w={96} className="w-24 h-24 rounded-3xl object-cover border-4 border-white bg-white shadow-lg" />
          <div className="flex-1 min-w-[220px] pt-12 sm:pt-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl lg:text-3xl font-extrabold">{k.name}</h1>
              {k.isVerified ? <BadgeCheck size={22} className="text-[#12865F]" aria-label="Verified kitchen" /> : null}
              <span className={`text-xs font-extrabold rounded-full px-2.5 py-1 ${k.isOpenNow ? "bg-[#EEFBF4] text-[#12865F]" : "bg-slate-100 text-slate-500"}`}>{k.isOpenNow ? "Open now" : k.closure ? `Closed until ${formatDay(k.closure.until)}` : "Closed"}</span>
            </div>
            {k.username ? <p className="text-sm text-slate-500">@{k.username}</p> : null}
          </div>
          <button type="button" onClick={onFollow} disabled={busy} aria-pressed={following} className={`h-12 px-6 rounded-full font-extrabold inline-flex items-center gap-2 transition-colors disabled:opacity-60 ${following ? "bg-white border-2 border-[#12865F] text-[#12865F]" : "bg-[#12865F] text-white hover:bg-[#0C4A38]"}`}>
            {following ? <><UserCheck size={18} />Following</> : <><UserPlus size={18} />Follow</>}
          </button>
        </div>
        <ClosedNotice closure={k.closure} className="mt-4 max-w-xl" />
        {k.tagline ? <p className="mt-4 text-slate-700 font-semibold">{k.tagline}</p> : null}
        {k.description ? <p className="mt-2 text-sm text-slate-600 max-w-3xl leading-relaxed">{k.description}</p> : null}
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600 font-semibold">
          <span className="inline-flex items-center gap-1.5"><Star size={15} className="fill-[#FFC21A] text-[#FFC21A]" />{k.ratingCount ? `${k.rating.toFixed(1)} (${k.ratingCount} reviews)` : "New kitchen"}</span>
          <span className="inline-flex items-center gap-1.5"><Heart size={15} className="text-[#12865F]" />{followers} followers</span>
          <span className="inline-flex items-center gap-1.5"><Clock size={15} className="text-[#12865F]" />{k.openingHours.opensAt} to {k.openingHours.closesAt} · {k.prepTimeMins} min prep</span>
          {address ? <span className="inline-flex items-center gap-1.5"><MapPin size={15} className="text-[#12865F]" />{address}</span> : null}
          {k.hygieneScore != null ? <span className="inline-flex items-center gap-1.5"><ShieldCheck size={15} className="text-[#12865F]" />Hygiene score {k.hygieneScore}</span> : null}
          {k.fssaiLicense ? <span className="text-slate-500">FSSAI {k.fssaiLicense}</span> : null}
        </div>
      </div>
    </div>
  );
}

export default function KitchenClient({ slug, initial }: { slug: string; initial?: KitchenDetail | null }) {
  const { data: kitchen, loading, error, reload, setData } = useAsync(() => kitchensApi.detail(slug), `kitchen:${slug}`, true, initial);
  const [tab, setTab] = useState<Tab>("menu");
  const [busy, setBusy] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const id = kitchen?.id;
  const stories = useAsync(() => storiesApi.forKitchen(id as string), `ks:${id}`, Boolean(id));

  useEffect(() => {
    // Deep link from the subscription wizard / notifications: /k/<slug>?tab=subscriptions
    if (new URLSearchParams(window.location.search).get("tab") === "subscriptions") setTab("subscriptions");
  }, []);

  useEffect(() => {
    if (kitchen?.name) document.title = `${kitchen.name} | FreshBhoj`;
  }, [kitchen?.name]);

  const follow = useCallback(async () => {
    if (!kitchen) return;
    setBusy(true);
    const prev = kitchen;
    setData((p) => (p ? { ...p, isFollowing: !p.isFollowing, followerCount: p.followerCount + (p.isFollowing ? -1 : 1) } : p));
    try {
      const r = await kitchensApi.toggleFollow(kitchen.id);
      setData((p) => (p ? { ...p, isFollowing: r.isFollowing, followerCount: r.followerCount } : p));
    } catch {
      setData((p) => (p ? { ...p, isFollowing: prev.isFollowing, followerCount: prev.followerCount } : p));
    } finally {
      setBusy(false);
    }
  }, [kitchen, setData]);

  const group = stories.data && stories.data.items.length ? [stories.data] : [];

  return (
    <div className="fb-rise">
      <Link href="/explore" className="inline-flex items-center gap-1 text-sm font-bold text-[#12865F] mb-4 hover:underline"><ChevronLeft size={16} />Back to Explore</Link>
      {loading ? (
        <div aria-busy aria-label="Loading kitchen"><Skeleton className="h-72 w-full rounded-[2rem]" /><div className="mt-6"><MealGridSkeleton count={4} /></div></div>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !kitchen ? (
        <EmptyState title="Kitchen not found" hint="This kitchen may have closed or moved." />
      ) : (
        <>
          <Header k={kitchen} onFollow={follow} following={kitchen.isFollowing} followers={kitchen.followerCount} busy={busy} />
          {group.length ? (
            <div className="mt-5">
              <StoriesRail groups={group} onOpen={() => setStoryOpen(true)} />
              {storyOpen ? <StoryViewer groups={group} startIndex={0} onClose={() => setStoryOpen(false)} /> : null}
            </div>
          ) : null}
          <div className="mt-6 flex gap-0 sm:gap-2 border-b border-slate-200 overflow-x-auto [scrollbar-width:none]" role="tablist">
            {(["menu", "reels", "reviews", "subscriptions"] as Tab[]).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => setTab(t)} className={`h-12 px-3.5 sm:px-5 shrink-0 whitespace-nowrap font-extrabold text-sm capitalize border-b-[3px] -mb-px transition-colors ${tab === t ? "border-[#12865F] text-[#12865F]" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
                {t === "menu" ? `Menu${kitchen.counts?.meals ? ` (${kitchen.counts.meals})` : ""}` : t === "reels" ? `Reels${kitchen.counts?.reels ? ` (${kitchen.counts.reels})` : ""}` : t === "subscriptions" ? "Subscriptions" : `Reviews${kitchen.counts?.reviews ? ` (${kitchen.counts.reviews})` : ""}`}
              </button>
            ))}
          </div>
          <div className="mt-5" role="tabpanel">
            {tab === "menu" ? <Menu kitchenId={kitchen.id} /> : tab === "subscriptions" ? <KitchenPlans kitchenId={kitchen.id} /> : tab === "reels" ? <KitchenReels kitchenId={kitchen.id} /> : <KitchenReviews kitchenId={kitchen.id} />}
          </div>
        </>
      )}
    </div>
  );
}
