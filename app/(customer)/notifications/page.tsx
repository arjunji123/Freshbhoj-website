"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck, Receipt, Repeat, Wallet } from "lucide-react";
import { subscriptionHref } from "../../../lib/accountLinks";
import { notificationsApi } from "../../../lib/accountApi";
import { useRouter } from "next/navigation";
import { setUnreadTotal } from "../../../lib/useNotificationUnread";
import type { CustomerNotification, NotificationCategory, NotificationReadResult } from "../../../lib/accountTypes";
import { Card, EmptyState, ErrorState, LoadMore, PageHeader, SkeletonList, errMsg, usePaged, useToast } from "../_account/ui";

type Filter = "ALL" | NotificationCategory;
const FILTERS: Array<{ key: Filter; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "ORDER", label: "Orders" },
  { key: "SUBSCRIPTION", label: "Meal plans" },
  { key: "WALLET", label: "Wallet" },
];
const ICON = { ORDER: Receipt, SUBSCRIPTION: Repeat, WALLET: Wallet } as const;

function target(n: CustomerNotification): string | null {
  if (n.data?.orderId) return `/orders/${n.data.orderId}`;
  if (n.data?.subscriptionId) return subscriptionHref(n.data.subscriptionId);
  // Inbox ids for subscription events look like `subscription:<uuid>:<state>`.
  const subId = n.id.startsWith("subscription:") ? n.id.split(":")[1] : null;
  if (subId) return subscriptionHref(subId);
  if (n.data?.walletTransactionId) return "/wallet";
  return null;
}

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

export default function NotificationsPage() {
  const [filter, setFilter] = useState<Filter>("ALL");
  const [counts, setCounts] = useState<Record<Filter, number | null>>({ ALL: null, ORDER: null, SUBSCRIPTION: null, WALLET: null });
  const [marking, setMarking] = useState(false);
  const toast = useToast();
  const router = useRouter();

  const list = usePaged((page) => notificationsApi.inbox({ page, limit: 20, category: filter === "ALL" ? undefined : filter }), [filter]);

  const loadCounts = useCallback(async () => {
    const results = await Promise.allSettled(FILTERS.map((f) => notificationsApi.unreadCount(f.key === "ALL" ? undefined : f.key)));
    setCounts({
      ALL: results[0].status === "fulfilled" ? results[0].value.unreadCount : null,
      ORDER: results[1].status === "fulfilled" ? results[1].value.unreadCount : null,
      SUBSCRIPTION: results[2].status === "fulfilled" ? results[2].value.unreadCount : null,
      WALLET: results[3].status === "fulfilled" ? results[3].value.unreadCount : null,
    });
  }, []);
  useEffect(() => { void loadCounts(); }, [loadCounts]);

  const applyCounts = (r: NotificationReadResult) => {
    if (r.unreadByCategory) {
      setCounts({ ALL: r.unreadCount, ORDER: r.unreadByCategory.ORDER, SUBSCRIPTION: r.unreadByCategory.SUBSCRIPTION, WALLET: r.unreadByCategory.WALLET });
    }
    setUnreadTotal(r.unreadCount);
  };

  const open = (n: CustomerNotification, href: string | null) => {
    if (!n.isRead) {
      // Optimistic: flip the row and bump the counts down now, reconcile with the server's numbers after.
      list.setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      setCounts((c) => ({
        ...c,
        ALL: c.ALL ? c.ALL - 1 : c.ALL,
        [n.category]: c[n.category] ? (c[n.category] as number) - 1 : c[n.category],
      }));
      setUnreadTotal((counts.ALL ?? 1) - 1);
      notificationsApi.markRead(n.id).then(applyCounts).catch(() => {
        list.setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: false } : x)));
        void loadCounts();
      });
    }
    if (href) router.push(href);
  };

  const markAll = async () => {
    setMarking(true);
    try {
      const res = await notificationsApi.markAllRead(filter === "ALL" ? undefined : filter);
      list.setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      if (res?.unreadByCategory) applyCounts(res);
      else void loadCounts();
      toast.show("All caught up");
    } catch (err) {
      toast.show(errMsg(err));
    } finally {
      setMarking(false);
    }
  };

  const total = filter === "ALL" ? counts.ALL ?? 0 : counts[filter] ?? 0;
  return (
    <div className="fb-rise max-w-4xl">
      <PageHeader
        title="Notifications"
        subtitle={total > 0 ? `${total} unread${filter === "ALL" ? "" : " here"}` : "Updates on your orders, meal plans and wallet."}
        action={total > 0 ? (
          <button type="button" onClick={() => void markAll()} disabled={marking} className="shrink-0 inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#EEFBF4] text-[#0C4A38] font-bold hover:bg-[#dff6ea] disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
            <CheckCheck size={17} /> {marking ? "Marking…" : filter === "ALL" ? "Mark all read" : "Mark these read"}
          </button>
        ) : undefined}
      />

      <div role="tablist" aria-label="Notification categories" className="flex gap-2 overflow-x-auto pb-1 mb-6">
        {FILTERS.map((f) => (
          <button key={f.key} role="tab" type="button" aria-selected={filter === f.key} onClick={() => setFilter(f.key)} className={`shrink-0 inline-flex items-center gap-2 h-11 px-5 rounded-full text-sm font-bold border-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${filter === f.key ? "bg-[#12865F] border-[#12865F] text-white" : "bg-white border-slate-200 text-slate-700 hover:border-[#12865F]"}`}>
            {f.label}
            {counts[f.key] ? <span className={`min-w-5 h-5 px-1.5 rounded-full text-[11px] font-extrabold flex items-center justify-center ${filter === f.key ? "bg-white text-[#0C4A38]" : "bg-[#FFC21A] text-[#0D1B1E]"}`}>{counts[f.key]}</span> : null}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {list.loading ? <SkeletonList rows={6} /> : list.error && !list.items.length ? <ErrorState message={list.error} onRetry={list.reload} /> : !list.items.length ? (
          <EmptyState icon={Bell} title="You are all caught up" text="Order updates, meal plan reminders and wallet activity will land here." />
        ) : (
          <>
            <Card className="overflow-hidden">
              {list.items.map((n, i) => {
                const showDay = i === 0 || dayLabel(n.createdAt) !== dayLabel(list.items[i - 1].createdAt);
                const Icon = ICON[n.category] ?? Bell;
                const href = target(n);
                const body = (
                  <div className="flex items-start gap-4 px-5 py-4">
                    <span className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${n.isRead ? "bg-slate-100 text-slate-400" : "bg-[#EEFBF4] text-[#12865F]"}`}><Icon size={20} /></span>
                    <div className="min-w-0 flex-1">
                      <p className={`font-bold ${n.isRead ? "text-slate-600" : "text-[#0D1B1E]"}`}>{n.title}</p>
                      <p className="text-sm text-slate-500 mt-0.5">{n.body}</p>
                      <p className="text-xs text-slate-400 mt-1.5">{new Date(n.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</p>
                    </div>
                    {!n.isRead ? <span aria-label="Unread" className="w-2.5 h-2.5 rounded-full bg-[#12865F] mt-2 shrink-0" /> : null}
                  </div>
                );
                return (
                  <div key={n.id}>
                    {showDay ? <p className="px-5 pt-4 pb-1 text-xs font-extrabold uppercase tracking-widest text-slate-400 bg-slate-50/60">{dayLabel(n.createdAt)}</p> : null}
                    <div className="border-b border-slate-100 last:border-0">
                      {href || !n.isRead ? (
                        <button type="button" onClick={() => open(n, href)} className="block w-full text-left hover:bg-[#EEFBF4]/50 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#12865F]">{body}</button>
                      ) : body}
                    </div>
                  </div>
                );
              })}
            </Card>
            <LoadMore hasMore={list.hasMore} loading={list.more} onClick={() => void list.loadMore()} />
          </>
        )}
      </div>
      {toast.node}
    </div>
  );
}
