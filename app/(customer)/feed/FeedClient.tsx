"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BadgeCheck, Bookmark, ChevronDown, ChevronUp, Heart, Play, Search, Share2, ShoppingBag, Store, Volume2, VolumeX, X } from "lucide-react";
import { reelsApi, rupees, type ReelFeedType } from "../../../lib/browseApi";
import { requireSignIn } from "../../../lib/guestGate";
import { cldUrl, videoPoster, videoUrl } from "../../../lib/imageUrl";
import type { Reel } from "../../../lib/browseTypes";
import { EmptyState, ErrorState, Img, Skeleton } from "../_browse/ui";
import { usePaged } from "../_browse/paged";

type Source = ReelFeedType | "saved";
const TABS: { key: Source; label: string }[] = [
  { key: "for_you", label: "For you" },
  { key: "following", label: "Following" },
  { key: "trending", label: "Trending" },
  { key: "saved", label: "Saved" },
];

function compact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(n);
}

function RailButton({ label, onClick, active, children, count }: { label: string; onClick: () => void; active?: boolean; children: React.ReactNode; count?: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <button type="button" onClick={onClick} aria-label={label} aria-pressed={active} title={label} className="w-12 h-12 rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-[#EEFBF4] hover:text-[#12865F] flex items-center justify-center shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-[#12865F]">
        {children}
      </button>
      {count ? <span className="text-xs font-extrabold text-slate-600">{count}</span> : null}
    </div>
  );
}

/** Preload tiers by distance from the visible reel: current + next 2 buffer fully, the previous one keeps its metadata, the rest are only a poster (no <video> element, so nothing is decoded or held in memory). */
type Tier = "full" | "meta" | "poster";
const tierOf = (d: number): Tier => (d >= 0 && d <= 2 ? "full" : d === -1 ? "meta" : "poster");
const POSTER_PREFETCH = 5;
const POSTER_W = 300;
const posterRaw = (r: Reel) => r.posterUrl ?? r.thumbnailUrl ?? videoPoster(r.videoUrl, POSTER_W * 2);
/** Poster at the exact size `<Img w={300}>` renders (2x on retina) so a prefetched poster is the one that is displayed. */
const posterSized = (r: Reel) => {
  const raw = posterRaw(r);
  return raw ? cldUrl(raw, { w: POSTER_W * (typeof window !== "undefined" && window.devicePixelRatio > 1.5 ? 2 : 1), fit: "limit" }) : null;
};

const ReelSlide = memo(function ReelSlide({
  reel, active, paused, onTogglePause, tier, muted, setMuted, onLike, onSave, onShare,
}: {
  reel: Reel;
  active: boolean;
  paused: boolean;
  onTogglePause: (id: string) => void;
  tier: Tier;
  muted: boolean;
  setMuted: (m: boolean) => void;
  onLike: (r: Reel) => void;
  onSave: (r: Reel) => void;
  onShare: (r: Reel) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [burst, setBurst] = useState(0);
  const [ready, setReady] = useState(false);
  const [vFailed, setVFailed] = useState(false);
  const hasVideo = tier !== "poster" && !vFailed;
  const poster = posterSized(reel);

  // Play only the visible, un-paused reel while the tab is visible; everything else pauses (and rewinds when it leaves).
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = muted;
    const sync = () => {
      if (active && !paused && document.visibilityState === "visible") v.play().catch(() => undefined);
      else v.pause();
    };
    sync();
    if (!active && v.currentTime > 0) v.currentTime = 0;
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [active, paused, muted, hasVideo]);

  // Leaving the preload window unmounts the <video>: drop its source so the decoder and buffers are released right away.
  useEffect(() => {
    const v = videoRef.current;
    return () => {
      if (v) {
        v.pause();
        v.removeAttribute("src");
        v.load();
      }
    };
  }, [hasVideo]);

  const like = () => {
    if (!reel.isLiked) setBurst((b) => b + 1);
    onLike(reel);
  };

  return (
    <div className="h-full snap-start snap-always flex items-center justify-center gap-4 lg:gap-6 py-2">
      <div
        className="relative h-full aspect-[9/16] max-w-full rounded-3xl overflow-hidden bg-[#0D1B1E] shadow-[0_30px_70px_-30px_rgba(12,74,56,0.6)] [contain:layout_paint]"
        onDoubleClick={like}
      >
        {/* The poster is always there; the video fades in over it once its first frame is decoded (no spinner, no black flash). */}
        <Img src={posterRaw(reel)} alt="" className="absolute inset-0 w-full h-full object-cover" w={POSTER_W} fit="limit" />
        {hasVideo ? (
          <video
            ref={videoRef}
            src={reel.streamUrl ?? videoUrl(reel.videoUrl, 720)}
            poster={poster ?? undefined}
            muted={muted}
            loop
            playsInline
            disablePictureInPicture
            preload={tier === "full" ? "auto" : "metadata"}
            onLoadedData={() => setReady(true)}
            onPlaying={() => setReady(true)}
            onError={() => setVFailed(true)}
            onClick={() => onTogglePause(reel.id)}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (barRef.current) barRef.current.style.width = `${v.duration ? (v.currentTime / v.duration) * 100 : 0}%`;
            }}
            className={`absolute inset-0 w-full h-full object-cover cursor-pointer transition-opacity duration-200 ${ready ? "opacity-100" : "opacity-0"}`}
          />
        ) : null}
        {paused && active ? (
          <button type="button" onClick={() => onTogglePause(reel.id)} aria-label="Play" className="absolute inset-0 m-auto w-20 h-20 rounded-full bg-black/50 text-white flex items-center justify-center"><Play size={34} className="fill-white" /></button>
        ) : null}
        {burst > 0 ? <Heart key={burst} size={96} className="absolute inset-0 m-auto fill-red-500 text-red-500 pointer-events-none animate-[fb-heart-pop_0.8s_ease-out_forwards]" aria-hidden /> : null}

        {reel.isSponsored ? <span className="absolute top-4 left-4 rounded-full bg-black/55 backdrop-blur text-white text-[11px] font-extrabold tracking-wide px-3 py-1.5">Sponsored</span> : null}
        <button type="button" onClick={() => setMuted(!muted)} aria-label={muted ? "Unmute" : "Mute"} className="absolute top-4 right-4 w-10 h-10 rounded-full bg-black/45 backdrop-blur text-white flex items-center justify-center hover:bg-black/65">
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>

        <div className="absolute inset-x-0 bottom-0 p-4 pt-24 bg-gradient-to-t from-black/85 via-black/40 to-transparent text-white">
          <Link href={`/k/${reel.kitchen.slug}`} className="inline-flex items-center gap-2 hover:opacity-90">
            <Img src={reel.kitchen.logoUrl} w={36} className="w-9 h-9 rounded-full object-cover border-2 border-white/80" />
            <span className="font-extrabold text-sm flex items-center gap-1">{reel.kitchen.name}{reel.kitchen.isVerified ? <BadgeCheck size={14} className="text-[#2BBE82]" /> : null}</span>
          </Link>
          {reel.caption ? <p className="text-sm mt-2 line-clamp-3">{reel.caption}</p> : null}
          {reel.hashtags?.length ? (
            <p className="text-xs font-bold text-[#7BD8AE] mt-1.5 flex flex-wrap gap-x-2">
              {reel.hashtags.slice(0, 5).map((h) => <Link key={h} href={`/feed?q=${encodeURIComponent(h.replace(/^#/, ""))}`}>{h.startsWith("#") ? h : `#${h}`}</Link>)}
            </p>
          ) : null}
          {reel.meal ? (
            <Link href={`/meal/${reel.meal.id}?reel=${reel.id}`} className="mt-3 flex items-center gap-3 rounded-2xl bg-white text-[#0D1B1E] p-2 pr-4 hover:bg-[#EEFBF4]">
              <Img src={reel.meal.image} w={44} className="w-11 h-11 rounded-xl object-cover" />
              <span className="flex-1 min-w-0"><span className="block text-sm font-extrabold truncate">{reel.meal.name}</span><span className="block text-xs text-slate-500">{rupees(reel.meal.price)}{reel.meal.proteinG ? ` · ${Math.round(reel.meal.proteinG)}g protein` : ""}</span></span>
              <ShoppingBag size={18} className="text-[#12865F]" />
            </Link>
          ) : null}
        </div>
        <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20" aria-hidden><div ref={barRef} className="h-full w-0 bg-[#2BBE82]" /></div>
      </div>

      <div className="hidden sm:flex flex-col gap-4 self-end pb-6">
        <RailButton label={reel.isLiked ? "Unlike" : "Like"} active={reel.isLiked} onClick={like} count={reel.stats.hideLikeCount ? undefined : compact(reel.stats.likes)}>
          <Heart size={22} className={`transition-transform ${reel.isLiked ? "fill-red-500 text-red-500 scale-110" : ""}`} />
        </RailButton>
        <RailButton label={reel.isSaved ? "Remove from saved" : "Save"} active={reel.isSaved} onClick={() => onSave(reel)}>
          <Bookmark size={21} className={reel.isSaved ? "fill-[#12865F] text-[#12865F]" : ""} />
        </RailButton>
        <RailButton label="Share" onClick={() => onShare(reel)} count={reel.stats.shares ? compact(reel.stats.shares) : undefined}><Share2 size={20} /></RailButton>
        <Link href={`/k/${reel.kitchen.slug}`} aria-label={`Visit ${reel.kitchen.name}`} title="Visit kitchen" className="w-12 h-12 rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-[#EEFBF4] hover:text-[#12865F] flex items-center justify-center shadow-sm"><Store size={20} /></Link>
      </div>
    </div>
  );
});

function FeedSearch({ q }: { q: string }) {
  const router = useRouter();
  const [text, setText] = useState(q);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    router.push(text.trim() ? `/feed?q=${encodeURIComponent(text.trim())}` : "/feed");
  };
  return (
    <form onSubmit={submit} role="search" className="ml-auto w-full sm:w-80">
      <label htmlFor="feed-q" className="sr-only">Search reels by hashtag, kitchen or dish</label>
      <div className="flex items-center h-10 rounded-full bg-white border-2 border-slate-200 focus-within:border-[#12865F]">
        <Search size={16} className="ml-3.5 text-slate-400" />
        <input id="feed-q" value={text} onChange={(e) => setText(e.target.value)} placeholder="Hashtag, kitchen or dish" className="flex-1 min-w-0 bg-transparent px-2.5 text-sm font-semibold outline-none" />
        {q ? <Link href="/feed" aria-label="Clear search" className="p-2 text-slate-400 hover:text-slate-700"><X size={16} /></Link> : null}
      </div>
    </form>
  );
}

export default function FeedClient() {
  const params = useSearchParams();
  const q = (params.get("q") ?? "").trim();
  const deepReel = params.get("reel");
  const kitchenId = params.get("kitchen") ?? undefined;

  const [source, setSource] = useState<Source>("for_you");
  const [active, setActive] = useState({ key: "", idx: 0 });
  const [pausedId, setPausedId] = useState<string | null>(null);
  const [muted, setMuted] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const viewed = useRef(new Set<string>());

  const resetKey = `${source}|${q}|${kitchenId ?? ""}`;
  // Cursor pagination when the backend offers it (stable under new reels, no COUNT); page-based otherwise.
  const cursorRef = useRef<{ key: string; next: string | null }>({ key: "", next: null });
  const { items, loading, error, hasNext, loadMore, retry, update } = usePaged<Reel>(async (page, signal) => {
    const cursor = page > 1 && cursorRef.current.key === resetKey ? cursorRef.current.next : null;
    const r =
      source === "saved"
        ? await reelsApi.saved({ page, limit: 8 })
        : await reelsApi.feed({ feed: source, q: q || undefined, kitchenId, ...(cursor ? { cursor } : { page }), limit: 8 }, signal);
    cursorRef.current = { key: resetKey, next: r.meta.nextCursor ?? null };
    if (page !== 1 || !deepReel) return r;
    const hit = r.items.find((x) => x.id === deepReel);
    if (hit) return { ...r, items: [hit, ...r.items.filter((x) => x.id !== deepReel)] };
    const d = await reelsApi.detail(deepReel).catch(() => null);
    return d ? { ...r, items: [d, ...r.items] } : r;
  }, resetKey);
  const activeIdx = active.key === resetKey ? active.idx : 0;

  // New source / search: back to the top of the scroller (DOM only).
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [resetKey]);

  // Which slide is centred.
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting && e.intersectionRatio >= 0.6) {
            setActive({ key: resetKey, idx: Number((e.target as HTMLElement).dataset.idx) });
            setPausedId(null);
          }
        }
      },
      { root, threshold: [0.6] },
    );
    root.querySelectorAll("[data-idx]").forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [items.length, resetKey]);

  // Infinite scroll + view counting.
  useEffect(() => {
    if (hasNext && !loading && activeIdx >= items.length - 5) loadMore();
    const r = items[activeIdx];
    if (r && !viewed.current.has(r.id)) {
      viewed.current.add(r.id);
      void reelsApi.recordView(r.id);
    }
    // loadMore identity changes each render; the guards above make this idempotent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIdx, items, hasNext, loading]);

  const togglePause = useCallback((id: string) => setPausedId((p) => (p === id ? null : id)), []);

  // Posters of the next 5 reels are fetched ahead of time so a swipe never shows an empty frame.
  const warmed = useRef(new Set<string>());
  useEffect(() => {
    for (const r of items.slice(activeIdx + 1, activeIdx + 1 + POSTER_PREFETCH)) {
      const u = posterSized(r);
      if (u && !warmed.current.has(u)) {
        warmed.current.add(u);
        const im = new Image();
        im.decoding = "async";
        im.src = u;
      }
    }
  }, [items, activeIdx]);

  const goTo = useCallback((i: number) => {
    const el = scroller.current?.querySelector<HTMLElement>(`[data-idx="${i}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const patch = useCallback((id: string, fn: (r: Reel) => Reel) => update((l) => l.map((r) => (r.id === id ? fn(r) : r))), [update]);

  const onLike = useCallback(
    async (r: Reel) => {
      const was = r.isLiked;
      patch(r.id, (x) => ({ ...x, isLiked: !was, stats: { ...x.stats, likes: Math.max(0, x.stats.likes + (was ? -1 : 1)) } }));
      try {
        const res = await reelsApi.toggleLike(r.id);
        patch(r.id, (x) => ({ ...x, isLiked: res.isLiked, stats: { ...x.stats, likes: res.likeCount } }));
      } catch {
        patch(r.id, () => r);
      }
    },
    [patch],
  );

  const onSave = useCallback(
    async (r: Reel) => {
      patch(r.id, (x) => ({ ...x, isSaved: !r.isSaved }));
      try {
        const res = await reelsApi.toggleSave(r.id);
        patch(r.id, (x) => ({ ...x, isSaved: res.isSaved }));
      } catch {
        patch(r.id, () => r);
      }
    },
    [patch],
  );

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 2000);
  };

  const onShare = useCallback(async (r: Reel) => {
    const url = `${window.location.origin}/feed?reel=${r.id}`;
    try {
      if (navigator.share) await navigator.share({ title: r.caption ?? r.kitchen.name, url });
      else {
        await navigator.clipboard.writeText(url);
        flash("Link copied");
      }
      void reelsApi.recordShare(r.id);
    } catch {
      /* cancelled */
    }
  }, []);

  // Keyboard: up/down (or j/k) between reels, m mute, l like.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input,textarea,select,[contenteditable]") || e.metaKey || e.ctrlKey) return;
      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        goTo(Math.min(items.length - 1, activeIdx + 1));
      } else if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        goTo(Math.max(0, activeIdx - 1));
      } else if (e.key === "m") setMuted((m) => !m);
      else if (e.key === "l" && items[activeIdx]) void onLike(items[activeIdx]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIdx, items, goTo, onLike]);

  const emptyHint = useMemo(() => {
    if (q) return `No reels match "${q}". Try a hashtag, a kitchen or a dish name.`;
    if (source === "following") return "Follow kitchens to see their reels here.";
    if (source === "saved") return "Tap the bookmark on a reel to save it for later.";
    return "No reels yet. Check back soon.";
  }, [q, source]);

  return (
    <div className="fb-rise">
      <style>{`@keyframes fb-heart-pop{0%{transform:scale(.3);opacity:0}25%{transform:scale(1.15);opacity:1}100%{transform:scale(1.5);opacity:0}}`}</style>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <h1 className="text-2xl font-extrabold mr-2">Food Feed</h1>
        <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]" role="tablist" aria-label="Feed">
          {TABS.map((t) => (
            <button key={t.key} role="tab" aria-selected={source === t.key} type="button" onClick={() => { if ((t.key === "following" || t.key === "saved") && !requireSignIn({ kind: "generic", reason: t.key === "following" ? "Sign in to see reels from the kitchens you follow." : "Sign in to see the reels you saved." })) return; setSource(t.key); }} className={`h-10 px-4 shrink-0 rounded-full text-sm font-bold border transition-colors ${source === t.key ? "bg-[#12865F] text-white border-[#12865F]" : "bg-white text-slate-700 border-slate-200 hover:border-[#12865F]"}`}>{t.label}</button>
          ))}
        </div>
        <FeedSearch key={q} q={q} />
      </div>
      {kitchenId ? <p className="text-sm text-slate-600 mb-3">Showing reels from one kitchen. <Link href="/feed" className="font-bold text-[#12865F] hover:underline">See all reels</Link></p> : null}

      <div className="relative">
        <div ref={scroller} className="h-[calc(100dvh-250px)] min-h-[440px] overflow-y-scroll snap-y snap-mandatory [scrollbar-width:none] [overscroll-behavior:contain] rounded-3xl" aria-label="Reels" tabIndex={-1}>
          {items.map((r, i) => (
            <div key={r.id} data-idx={i} className="h-full">
              <ReelSlide reel={r} active={i === activeIdx} paused={pausedId === r.id} onTogglePause={togglePause} tier={tierOf(i - activeIdx)} muted={muted} setMuted={setMuted} onLike={onLike} onSave={onSave} onShare={onShare} />
            </div>
          ))}
          {loading && items.length === 0 ? (
            <div className="h-full flex items-center justify-center" aria-busy aria-label="Loading reels"><Skeleton className="h-full aspect-[9/16] rounded-3xl" /></div>
          ) : null}
          {!loading && error && items.length === 0 ? <div className="h-full flex items-center justify-center"><ErrorState message={error} onRetry={retry} /></div> : null}
          {!loading && !error && items.length === 0 ? <div className="h-full flex items-center justify-center"><EmptyState title="Nothing to watch here" hint={emptyHint} /></div> : null}
        </div>

        {items.length > 1 ? (
          <div className="hidden lg:flex flex-col gap-3 absolute right-2 top-1/2 -translate-y-1/2">
            <button type="button" onClick={() => goTo(Math.max(0, activeIdx - 1))} disabled={activeIdx === 0} aria-label="Previous reel" className="w-11 h-11 rounded-full bg-white border border-slate-200 shadow flex items-center justify-center disabled:opacity-40 hover:text-[#12865F]"><ChevronUp size={20} /></button>
            <button type="button" onClick={() => goTo(Math.min(items.length - 1, activeIdx + 1))} disabled={activeIdx >= items.length - 1} aria-label="Next reel" className="w-11 h-11 rounded-full bg-white border border-slate-200 shadow flex items-center justify-center disabled:opacity-40 hover:text-[#12865F]"><ChevronDown size={20} /></button>
          </div>
        ) : null}
        {toast ? <p role="status" className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-[#0D1B1E] text-white text-sm font-bold rounded-full px-4 py-2">{toast}</p> : null}
      </div>
      <p className="hidden lg:block text-xs text-slate-500 mt-3 text-center">Use the up and down arrow keys to move between reels. M mutes, L likes.</p>
      {error && items.length > 0 ? <p role="alert" className="text-center text-sm font-bold text-red-600 mt-2">{error}</p> : null}
      {/* Mobile quick actions (the rail is hidden under sm) */}
      {items[activeIdx] ? (
        <div className="sm:hidden mt-3 flex justify-center gap-3">
          <button type="button" onClick={() => onLike(items[activeIdx])} aria-label="Like" className="h-11 px-5 rounded-full bg-white border border-slate-200 font-bold inline-flex items-center gap-2"><Heart size={18} className={items[activeIdx].isLiked ? "fill-red-500 text-red-500" : ""} />{items[activeIdx].stats.hideLikeCount ? "Like" : compact(items[activeIdx].stats.likes)}</button>
          <button type="button" onClick={() => onSave(items[activeIdx])} aria-label="Save" className="h-11 w-11 rounded-full bg-white border border-slate-200 flex items-center justify-center"><Bookmark size={18} className={items[activeIdx].isSaved ? "fill-[#12865F] text-[#12865F]" : ""} /></button>
          <button type="button" onClick={() => onShare(items[activeIdx])} aria-label="Share" className="h-11 w-11 rounded-full bg-white border border-slate-200 flex items-center justify-center"><Share2 size={18} /></button>
        </div>
      ) : null}
    </div>
  );
}
