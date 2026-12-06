"use client";

import Link from "next/link";
import { useState } from "react";
import { Bookmark, ChefHat, Film, Heart, Play } from "lucide-react";
import { favouritesApi } from "../../../lib/accountApi";
import { reelHref } from "../../../lib/accountLinks";
import FollowingGrid from "../_account/FollowingGrid";
import { MealTile } from "../_account/cards";
import { EmptyState, ErrorState, LoadMore, PageHeader, Pills, SkeletonGrid, errMsg, usePaged, useToast } from "../_account/ui";
import OptimizedImage from "../../Components/OptimizedImage";

type Tab = "dishes" | "kitchens" | "reels";
const TABS: Array<{ key: Tab; label: string; icon: typeof Heart }> = [
  { key: "dishes", label: "Dishes", icon: Heart },
  { key: "kitchens", label: "Kitchens", icon: ChefHat },
  { key: "reels", label: "Reels", icon: Film },
];

export default function FavouritesPage() {
  const [tab, setTab] = useState<Tab>("dishes");
  return (
    <div className="fb-rise">
      <PageHeader title="Favourites" subtitle="Dishes you've hearted, kitchens you follow and reels you've saved." />
      <div className="mb-6">
        <Pills label="Favourites" items={TABS} value={tab} onChange={setTab} />
      </div>
      <div role="tabpanel">
        {tab === "dishes" ? <Dishes /> : tab === "kitchens" ? <FollowingGrid /> : <Reels />}
      </div>
    </div>
  );
}

function Dishes() {
  const list = usePaged((page) => favouritesApi.meals({ page, limit: 12 }));
  const toast = useToast();
  const remove = async (id: string) => {
    try {
      await favouritesApi.toggleMeal(id);
      list.setItems((p) => p.filter((m) => m.id !== id));
      toast.show("Removed from favourites");
    } catch (err) {
      toast.show(errMsg(err));
    }
  };
  if (list.loading) return <SkeletonGrid />;
  if (list.error && !list.items.length) return <ErrorState message={list.error} onRetry={list.reload} />;
  if (!list.items.length) return <EmptyState icon={Heart} title="No favourite dishes yet" text="Tap the heart on any dish to keep it here for later." cta={{ href: "/explore", label: "Explore dishes" }} />;
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
        {list.items.map((m) => (
          <MealTile key={m.id} meal={m} action={
            <button type="button" onClick={() => void remove(m.id)} aria-label={`Remove ${m.name} from favourites`} className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/95 shadow flex items-center justify-center text-red-500 hover:scale-110 transition-transform focus-visible:outline-2 focus-visible:outline-[#12865F]"><Heart size={18} className="fill-current" /></button>
          } />
        ))}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.more} onClick={() => void list.loadMore()} />
      {toast.node}
    </>
  );
}

function Reels() {
  const list = usePaged((page) => favouritesApi.savedReels({ page, limit: 12 }));
  const toast = useToast();
  const remove = async (id: string) => {
    try {
      await favouritesApi.toggleReelSave(id);
      list.setItems((p) => p.filter((r) => r.id !== id));
      toast.show("Removed from saved reels");
    } catch (err) {
      toast.show(errMsg(err));
    }
  };
  if (list.loading) return <SkeletonGrid count={8} aspect="aspect-[9/12]" />;
  if (list.error && !list.items.length) return <ErrorState message={list.error} onRetry={list.reload} />;
  if (!list.items.length) return <EmptyState icon={Bookmark} title="No saved reels yet" text="Save reels from the Food Feed and find them here." cta={{ href: "/feed", label: "Open Food Feed" }} />;
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-5">
        {list.items.map((r) => (
          <div key={r.id} className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-[9/14] shadow-[0_10px_30px_-14px_rgba(16,42,32,0.3)] group">
            <Link href={reelHref(r.id)} className="absolute inset-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white" aria-label={`Open reel from ${r.kitchen.name}`}>
              {r.thumbnailUrl ? <OptimizedImage src={r.thumbnailUrl} alt="" sizes="(min-width:1024px) 220px, 45vw" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" /> : null}
              <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
              <span className="absolute top-3 left-3 w-9 h-9 rounded-full bg-white/25 backdrop-blur flex items-center justify-center text-white"><Play size={16} className="fill-current" /></span>
              <span className="absolute bottom-3 left-3 right-3 text-white">
                <span className="block font-extrabold text-sm truncate">{r.kitchen.name}</span>
                {r.caption ? <span className="block text-xs text-white/80 line-clamp-2">{r.caption}</span> : null}
              </span>
            </Link>
            <button type="button" onClick={() => void remove(r.id)} aria-label="Remove from saved reels" className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 text-[#12865F] flex items-center justify-center shadow hover:scale-110 transition-transform"><Bookmark size={16} className="fill-current" /></button>
          </div>
        ))}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.more} onClick={() => void list.loadMore()} />
      {toast.node}
    </>
  );
}
