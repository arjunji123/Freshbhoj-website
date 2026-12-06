"use client";

import { UserCheck } from "lucide-react";
import { useState } from "react";
import { followingApi } from "../../../lib/accountApi";
import { KitchenTile } from "./cards";
import { EmptyState, ErrorState, LoadMore, SkeletonGrid, errMsg, usePaged, useTapConfirm, useToast } from "./ui";

export default function FollowingGrid() {
  const list = usePaged((page) => followingApi.list({ page, limit: 12 }));
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();
  const confirm = useTapConfirm();

  const unfollow = async (id: string, name: string) => {
    if (!confirm.tap(id)) return;
    setBusy(id);
    try {
      await followingApi.toggle(id);
      list.setItems((prev) => prev.filter((k) => k.id !== id));
      toast.show(`Unfollowed ${name}`);
    } catch (err) {
      toast.show(errMsg(err));
    } finally {
      setBusy(null);
    }
  };

  if (list.loading) return <SkeletonGrid count={8} aspect="aspect-[16/9]" />;
  if (list.error && list.items.length === 0) return <ErrorState message={list.error} onRetry={list.reload} />;
  if (list.items.length === 0) return <EmptyState icon={UserCheck} title="You aren't following any kitchens yet" text="Follow kitchens you love and their new dishes and reels will show up for you." cta={{ href: "/explore", label: "Discover kitchens" }} />;
  return (
    <>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
        {list.items.map((k) => (
          <KitchenTile
            key={k.id}
            kitchen={k}
            action={<button type="button" disabled={busy === k.id} onClick={() => void unfollow(k.id, k.name)} className="w-full h-10 rounded-full bg-slate-100 text-slate-700 text-sm font-bold hover:bg-red-50 hover:text-red-600 disabled:opacity-60 transition-colors">{busy === k.id ? "Updating…" : confirm.armed === k.id ? "Tap again to unfollow" : "Following · Unfollow"}</button>}
          />
        ))}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.more} onClick={() => void list.loadMore()} />
      {toast.node}
    </>
  );
}
