"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BadgeCheck, ChevronLeft, ChevronRight, Heart, Pause, Play, ShoppingBag, X } from "lucide-react";
import { rupees as rupeesOf, storiesApi } from "../../../lib/browseApi";
import { cldUrl, videoUrl } from "../../../lib/imageUrl";
import type { KitchenStoryGroup } from "../../../lib/browseTypes";
import { Img, InitialsMark, Skeleton } from "./ui";

export function StoriesRailSkeleton() {
  return (
    <div className="flex gap-4 overflow-hidden" aria-busy aria-label="Loading stories">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex flex-col items-center gap-2 shrink-0">
          <Skeleton className="w-[76px] h-[76px] rounded-full" />
          <Skeleton className="w-14 h-3" />
        </div>
      ))}
    </div>
  );
}

export function StoriesRail({ groups, onOpen }: { groups: KitchenStoryGroup[]; onOpen: (index: number) => void }) {
  if (groups.length === 0) return null;
  return (
    <div className="fb-rail !gap-3 sm:!gap-4 pb-2 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0" role="list" aria-label="Kitchen stories">
      {groups.map((g, i) => (
        <button
          key={g.kitchen.id}
          type="button"
          role="listitem"
          onClick={() => onOpen(i)}
          className="flex flex-col items-center gap-2 shrink-0 w-[84px] group focus-visible:outline-2 focus-visible:outline-[#12865F] rounded-2xl"
          aria-label={`${g.kitchen.name}, ${g.storyCount} stories${g.hasUnseen ? ", new" : ""}`}
        >
          <span className={`p-[3px] rounded-full ${g.hasUnseen ? "bg-[conic-gradient(from_180deg,#2BBE82,#12865F,#FFC21A,#2BBE82)]" : "bg-slate-300"}`}>
            <span className="block p-[3px] rounded-full bg-[#FAFCFB]">
              <Img src={g.kitchen.logoUrl || g.coverImage} alt="" w={68} fallback={<InitialsMark name={g.kitchen.name} className="text-xl" />} className="w-[68px] h-[68px] rounded-full object-cover group-hover:scale-105 transition-transform motion-reduce:transition-none" />
            </span>
          </span>
          <span className="text-xs font-bold text-slate-700 truncate w-full text-center">{g.kitchen.name}</span>
        </button>
      ))}
    </div>
  );
}

/** Full-screen viewer: arrow keys / swipe-style buttons between stories (left/right) and kitchens, Esc to close, space to pause. */
export function StoryViewer({ groups, startIndex, onClose }: { groups: KitchenStoryGroup[]; startIndex: number; onClose: () => void }) {
  const [gi, setGi] = useState(startIndex);
  const [si, setSi] = useState(() => {
    const first = groups[startIndex]?.items.findIndex((i) => !i.isSeen);
    return first && first > 0 ? first : 0;
  });
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [likes, setLikes] = useState<Record<string, boolean>>({});
  const videoRef = useRef<HTMLVideoElement>(null);
  const touchX = useRef<number | null>(null);

  const group = groups[gi];
  const item = group?.items[si];

  const next = useCallback(() => {
    if (!group) return;
    if (si < group.items.length - 1) {
      setSi(si + 1);
    } else if (gi < groups.length - 1) {
      setGi(gi + 1);
      setSi(0);
    } else onClose();
  }, [group, si, gi, groups.length, onClose]);

  const prev = useCallback(() => {
    if (si > 0) setSi(si - 1);
    else if (gi > 0) {
      setGi(gi - 1);
      setSi(0);
    }
  }, [si, gi]);

  // Warm the next two stories (image bytes / video poster) so tapping forward never shows an empty frame.
  useEffect(() => {
    if (!group) return;
    const upcoming = [...group.items.slice(si + 1, si + 3), ...(si + 1 >= group.items.length ? (groups[gi + 1]?.items.slice(0, 1) ?? []) : [])];
    for (const it of upcoming) {
      const u = it.mediaType === "IMAGE" ? it.mediaUrl : it.thumbnailUrl;
      if (u) {
        const im = new Image();
        im.decoding = "async";
        im.src = cldUrl(u, { w: 540 * (window.devicePixelRatio > 1.5 ? 2 : 1), fit: "limit" });
      }
    }
  }, [group, gi, groups, si]);

  // Mark seen + reset progress when the story changes.
  useEffect(() => {
    setProgress(0);
    if (item && !item.isSeen) storiesApi.markSeen(item.id).catch(() => undefined);
  }, [item]);

  // Image stories advance on a timer; videos advance when they end.
  useEffect(() => {
    if (!item || paused) return;
    const total = Math.max(3, item.durationSec || 5) * 1000;
    const start = Date.now() - progress * total;
    const t = setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / total);
      if (item.mediaType === "IMAGE") {
        setProgress(p);
        if (p >= 1) next();
      }
    }, 80);
    return () => clearInterval(t);
    // progress intentionally excluded: it is only read as the resume offset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item, paused, next]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (paused) v.pause();
    else v.play().catch(() => undefined);
  }, [paused, item]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [next, prev, onClose]);

  if (!group || !item) return null;
  const liked = likes[item.id] ?? item.isLiked;

  const like = async () => {
    setLikes((l) => ({ ...l, [item.id]: !liked }));
    try {
      const r = await storiesApi.toggleLike(item.id);
      setLikes((l) => ({ ...l, [item.id]: r.isLiked }));
    } catch {
      setLikes((l) => ({ ...l, [item.id]: liked }));
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center" role="dialog" aria-modal="true" aria-label={`${group.kitchen.name} stories`}>
      <button type="button" onClick={onClose} aria-label="Close stories" className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/10 text-white hover:bg-white/20 flex items-center justify-center z-10">
        <X size={22} />
      </button>
      <button type="button" onClick={prev} aria-label="Previous" className="hidden sm:flex absolute left-6 lg:left-[22%] w-12 h-12 rounded-full bg-white/10 text-white hover:bg-white/20 items-center justify-center z-10">
        <ChevronLeft size={24} />
      </button>
      <button type="button" onClick={next} aria-label="Next" className="hidden sm:flex absolute right-6 lg:right-[22%] w-12 h-12 rounded-full bg-white/10 text-white hover:bg-white/20 items-center justify-center z-10">
        <ChevronRight size={24} />
      </button>

      <div
        className="relative h-[100dvh] sm:h-[88vh] aspect-[9/16] max-w-full bg-black sm:rounded-3xl overflow-hidden shadow-2xl"
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (dx < -50) next();
          else if (dx > 50) prev();
        }}
      >
        {item.mediaType === "VIDEO" ? (
          <video
            key={item.id}
            ref={videoRef}
            src={item.streamUrl ?? videoUrl(item.mediaUrl, 720)}
            poster={item.posterUrl ?? (item.thumbnailUrl ? cldUrl(item.thumbnailUrl, { w: 540, fit: "limit" }) : undefined)}
            preload="auto"
            autoPlay
            playsInline
            muted={false}
            onTimeUpdate={(e) => setProgress(e.currentTarget.duration ? e.currentTarget.currentTime / e.currentTarget.duration : 0)}
            onEnded={next}
            className="w-full h-full object-cover"
          />
        ) : (
          <Img key={item.id} src={item.mediaUrl} alt={item.caption ?? ""} w={540} fit="limit" priority className="w-full h-full object-cover" />
        )}
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/60 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/75 to-transparent pointer-events-none" />

        <div className="absolute top-3 inset-x-3 flex gap-1" aria-hidden>
          {group.items.map((it, i) => (
            <span key={it.id} className="h-[3px] flex-1 rounded-full bg-white/30 overflow-hidden">
              <span className="block h-full bg-white" style={{ width: i < si ? "100%" : i === si ? `${progress * 100}%` : "0%" }} />
            </span>
          ))}
        </div>

        <div className="absolute top-7 inset-x-3 flex items-center gap-3 text-white">
          <Link href={`/k/${group.kitchen.slug}`} onClick={onClose} className="flex items-center gap-2.5 min-w-0 hover:opacity-90">
            <Img src={group.kitchen.logoUrl} w={40} className="w-10 h-10 rounded-full object-cover border-2 border-white/80" />
            <span className="min-w-0">
              <span className="flex items-center gap-1 font-extrabold text-sm truncate">
                {group.kitchen.name}
                {group.kitchen.isVerified ? <BadgeCheck size={14} className="text-[#2BBE82] shrink-0" /> : null}
              </span>
              <span className="block text-xs text-white/70 truncate">{group.kitchen.locality ?? "View kitchen"}</span>
            </span>
          </Link>
          <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play" : "Pause"} className="ml-auto w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center">
            {paused ? <Play size={16} /> : <Pause size={16} />}
          </button>
        </div>

        <div className="absolute bottom-4 inset-x-4 text-white">
          {item.caption ? <p className="text-sm font-semibold mb-3 line-clamp-3">{item.caption}</p> : null}
          <div className="flex items-center gap-3">
            {item.meal ? (
              <Link href={`/meal/${item.meal.id}`} onClick={onClose} className="flex-1 min-w-0 flex items-center gap-3 rounded-2xl bg-white text-[#0D1B1E] p-2 pr-4 hover:bg-[#EEFBF4]">
                <Img src={item.meal.image} w={44} className="w-11 h-11 rounded-xl object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-extrabold truncate">{item.meal.name}</span>
                  <span className="block text-xs text-slate-500">{rupeesOf(item.meal.price)}</span>
                </span>
                <ShoppingBag size={18} className="text-[#12865F]" />
              </Link>
            ) : (
              <span className="flex-1" />
            )}
            <button type="button" onClick={like} aria-pressed={liked} aria-label={liked ? "Unlike" : "Like"} className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center">
              <Heart size={22} className={liked ? "fill-red-500 text-red-500" : "text-white"} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
