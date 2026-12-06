"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Receipt, RotateCw, Star } from "lucide-react";
import { ordersApi, reviewsApi } from "../../../lib/commerceApi";
import { setCart } from "../../../lib/useCartCount";
import type { OrderCard, OrderStatus, PendingReviewPrompt } from "../../../lib/commerceTypes";
import OrdersTabs from "../_commerce/OrdersTabs";
import { EmptyState, ErrorState, PageTitle, Skeleton, Spinner, StatusPill, Thumb, btnGhost, card, errMsg, formatDateTime, inr } from "../_commerce/ui";

const FILTERS: Array<{ label: string; statuses?: OrderStatus[] }> = [
  { label: "All" },
  { label: "Active", statuses: ["SCHEDULED", "PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY"] },
  { label: "Delivered", statuses: ["DELIVERED"] },
  { label: "Cancelled", statuses: ["CANCELLED"] },
];

export default function OrdersPage() {
  const [filter, setFilter] = useState(0);
  const [orders, setOrders] = useState<OrderCard[] | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingReviewPrompt[]>([]);
  const [reordering, setReordering] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "err"; text: string; cart?: boolean } | null>(null);
  const seq = useRef(0);

  const load = useCallback(async (nextPage: number, replace: boolean) => {
    const mine = ++seq.current;
    setError(null);
    if (replace) setOrders(null);
    else setLoadingMore(true);
    try {
      const res = await ordersApi.history({ page: nextPage, limit: 10, status: FILTERS[filter].statuses });
      if (mine !== seq.current) return;
      setOrders((cur) => (replace ? res.items : [...(cur ?? []), ...res.items]));
      setPage(nextPage);
      setHasMore(res.meta.hasNextPage);
    } catch (e) {
      if (mine === seq.current) setError(errMsg(e, "Could not load your orders."));
    } finally {
      if (mine === seq.current) setLoadingMore(false);
    }
  }, [filter]);

  useEffect(() => {
    void load(1, true);
  }, [load]);

  useEffect(() => {
    reviewsApi.pending().then((p) => setPending(p.slice(0, 3))).catch(() => undefined);
  }, []);

  const reorder = async (o: OrderCard) => {
    setReordering(o.id);
    setNotice(null);
    try {
      const r = await ordersApi.reorder(o.id);
      setCart(r.cart);
      setNotice({
        tone: "ok",
        cart: true,
        text: `${r.addedCount} ${r.addedCount === 1 ? "item" : "items"} from ${o.kitchen.name} are back in your cart.${r.skippedItems.length ? ` Unavailable and skipped: ${r.skippedItems.join(", ")}.` : ""}`,
      });
    } catch (e) {
      setNotice({ tone: "err", text: errMsg(e, "Could not reorder.") });
    } finally {
      setReordering(null);
    }
  };

  return (
    <div>
      <PageTitle title="Your orders" subtitle="Track, reorder and review your meals." />
      <OrdersTabs active="orders" />

      {pending.length ? (
        <section className="mb-6 grid gap-3 md:grid-cols-3" aria-label="Orders waiting for a review">
          {pending.map((p) => (
            <Link key={p.orderId} href={`/orders/${p.orderId}#review`} className={`${card} p-3.5 flex items-center gap-3 hover:shadow-[0_8px_24px_-8px_rgba(18,134,95,0.25)] transition-shadow focus-visible:outline-2 focus-visible:outline-[#12865F]`}>
              <Thumb src={p.highlightItem?.imageUrl ?? p.kitchen.logoUrl} size={52} />
              <div className="min-w-0 flex-1">
                <p className="font-extrabold truncate">How was {p.kitchen.name}?</p>
                <p className="text-xs text-slate-500 font-semibold truncate">{p.highlightItem?.name ?? `Order ${p.orderNumber}`}</p>
              </div>
              <span className="inline-flex items-center gap-1 h-8 px-3 rounded-full bg-[#FFF6D6] text-sm font-extrabold text-[#8A5A00]"><Star size={14} className="fill-current" /> Rate</span>
            </Link>
          ))}
        </section>
      ) : null}

      <div className="-mx-4 px-4 sm:mx-0 sm:px-0 mb-6 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex gap-2 w-max" role="tablist" aria-label="Filter orders">
          {FILTERS.map((f, i) => (
            <button key={f.label} type="button" role="tab" aria-selected={filter === i} onClick={() => setFilter(i)} className={`h-10 px-5 rounded-full text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${filter === i ? "bg-[#0D1B1E] text-white" : "bg-white ring-1 ring-slate-200 text-slate-600 hover:ring-slate-300"}`}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {notice ? (
        <div role={notice.tone === "err" ? "alert" : "status"} className={`mb-5 rounded-2xl px-4 py-3 text-sm font-semibold flex flex-wrap items-center justify-between gap-3 ${notice.tone === "ok" ? "bg-[#EEFBF4] text-[#0C4A38]" : "bg-red-50 text-red-700"}`}>
          <span>{notice.text}</span>
          {notice.cart ? <Link href="/cart" className="font-extrabold underline">View cart</Link> : null}
        </div>
      ) : null}

      {error && !orders ? (
        <ErrorState message={error} onRetry={() => void load(1, true)} />
      ) : orders === null ? (
        <div className="grid gap-4 lg:grid-cols-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-44" />)}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState icon={<Receipt size={44} strokeWidth={1.6} />} title={filter === 0 ? "No orders yet" : `No ${FILTERS[filter].label.toLowerCase()} orders`} text="When you order, it shows up here so you can track it and order again in one tap." href="/explore" cta="Explore meals" />
      ) : (
        <>
          <ul className="grid gap-4 lg:grid-cols-2">
            {orders.map((o) => (
              <li key={o.id} className={`${card} overflow-hidden flex flex-col hover:shadow-[0_10px_28px_-10px_rgba(15,23,42,0.18)] transition-shadow`}>
                <Link href={`/orders/${o.id}`} className="flex gap-4 p-4 sm:p-5 group focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#12865F]">
                  <div className="relative shrink-0 w-[88px] h-[88px] sm:w-[104px] sm:h-[104px]">
                    <div className="w-full h-full [&>*]:!w-full [&>*]:!h-full">
                      <Thumb src={o.thumbnails[0] ?? null} size={104} round="rounded-2xl" />
                    </div>
                    {o.thumbnails.length > 1 ? (
                      <span className="absolute -bottom-1.5 -right-1.5 h-6 min-w-6 px-1.5 rounded-full bg-white shadow ring-1 ring-slate-900/10 text-[11px] font-extrabold text-slate-600 flex items-center justify-center">+{o.thumbnails.length - 1}</span>
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-extrabold text-[17px] leading-tight truncate group-hover:text-[#12865F] transition-colors">{o.kitchen.name}</p>
                    </div>
                    <div className="mt-1.5"><StatusPill status={o.status} label={o.statusLabel} /></div>
                    <p className="text-sm text-slate-500 font-medium line-clamp-2 mt-2">{o.itemSummary}</p>
                    <p className="text-xs text-slate-400 font-semibold mt-auto pt-1.5">#{o.orderNumber} · {formatDateTime(o.placedAt)}</p>
                  </div>
                </Link>
                <div className="mt-auto px-4 sm:px-5 py-3 bg-slate-50/70 flex items-center justify-between gap-3">
                  <p className="font-extrabold text-lg tabular-nums">{inr(o.totalAmount)}</p>
                  <div className="flex gap-2">
                    {o.isActive ? <Link href={`/orders/${o.id}`} className={`${btnGhost} !h-10`}>Track</Link> : null}
                    {o.status === "DELIVERED" && !o.isRated ? <Link href={`/orders/${o.id}#review`} className={`${btnGhost} !h-10`}><Star size={15} /> Rate</Link> : null}
                    {o.canReorder ? (
                      <button type="button" disabled={reordering === o.id} onClick={() => void reorder(o)} className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-[#12865F] text-white text-sm font-extrabold hover:bg-[#0f7351] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
                        {reordering === o.id ? <Spinner className="w-4 h-4" /> : <RotateCw size={15} />} Reorder
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {error ? <p role="alert" className="mt-4 text-sm font-semibold text-red-600">{error}</p> : null}
          {hasMore ? (
            <div className="mt-6 text-center">
              <button type="button" disabled={loadingMore} onClick={() => void load(page + 1, false)} className={btnGhost}>
                {loadingMore ? <Spinner className="w-4 h-4" /> : null} Load more
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
