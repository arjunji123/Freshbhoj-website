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
  { label: "Active", statuses: ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY"] },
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
            <Link key={p.orderId} href={`/orders/${p.orderId}#review`} className={`${card} p-4 flex items-center gap-3 hover:border-[#12865F] transition-colors`}>
              <Thumb src={p.highlightItem?.imageUrl ?? p.kitchen.logoUrl} size={48} />
              <div className="min-w-0 flex-1">
                <p className="font-extrabold truncate">How was {p.kitchen.name}?</p>
                <p className="text-xs text-slate-500 font-semibold truncate">{p.highlightItem?.name ?? `Order ${p.orderNumber}`}</p>
              </div>
              <span className="inline-flex items-center gap-1 text-sm font-extrabold text-[#12865F]"><Star size={15} /> Rate</span>
            </Link>
          ))}
        </section>
      ) : null}

      <div className="flex flex-wrap gap-2 mb-6" role="tablist" aria-label="Filter orders">
        {FILTERS.map((f, i) => (
          <button key={f.label} type="button" role="tab" aria-selected={filter === i} onClick={() => setFilter(i)} className={`h-10 px-5 rounded-full border-2 text-sm font-bold transition-colors ${filter === i ? "border-[#12865F] bg-[#EEFBF4] text-[#0C4A38]" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}>
            {f.label}
          </button>
        ))}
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
        <div className="grid gap-4 xl:grid-cols-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-40" />)}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState icon={<Receipt size={36} />} title={filter === 0 ? "No orders yet" : `No ${FILTERS[filter].label.toLowerCase()} orders`} text="When you order, it shows up here so you can track it and order again in one tap." href="/explore" cta="Find a meal" />
      ) : (
        <>
          <ul className="grid gap-4 xl:grid-cols-2">
            {orders.map((o) => (
              <li key={o.id} className={`${card} p-5 flex flex-col`}>
                <Link href={`/orders/${o.id}`} className="flex gap-4 group">
                  <div className="flex -space-x-3 shrink-0">
                    {(o.thumbnails.length ? o.thumbnails.slice(0, 3) : [null]).map((t, i) => <span key={i} className="rounded-2xl ring-2 ring-white"><Thumb src={t} size={64} /></span>)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-extrabold truncate group-hover:text-[#12865F]">{o.kitchen.name}</p>
                      <StatusPill status={o.status} label={o.statusLabel} />
                    </div>
                    <p className="text-sm text-slate-500 font-medium truncate mt-0.5">{o.itemSummary}</p>
                    <p className="text-xs text-slate-400 font-semibold mt-1">#{o.orderNumber} · {formatDateTime(o.placedAt)}</p>
                  </div>
                </Link>
                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <p className="font-extrabold text-lg tabular-nums">{inr(o.totalAmount)}</p>
                  <div className="flex gap-2">
                    {o.isActive ? <Link href={`/orders/${o.id}`} className={`${btnGhost} !h-10`}>Track</Link> : null}
                    {o.status === "DELIVERED" && !o.isRated ? <Link href={`/orders/${o.id}#review`} className={`${btnGhost} !h-10`}><Star size={15} /> Rate</Link> : null}
                    {o.canReorder ? (
                      <button type="button" disabled={reordering === o.id} onClick={() => void reorder(o)} className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-[#12865F] text-white text-sm font-extrabold hover:bg-[#0f7351] disabled:opacity-60">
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
