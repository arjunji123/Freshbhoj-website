"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck, Megaphone, Receipt, Repeat, Wallet } from "lucide-react";
import { safeDeepLink, subscriptionHref } from "../../../lib/accountLinks";
import { notificationsApi } from "../../../lib/accountApi";
import { useRouter } from "next/navigation";
import { setUnreadTotal } from "../../../lib/useNotificationUnread";
import type { CustomerNotification, NotificationCategory, NotificationReadResult } from "../../../lib/accountTypes";
import { Card, EmptyState, ErrorState, LoadMore, PageHeader, Pills, SkeletonList, errMsg, usePaged, useToast } from "../_account/ui";

type Filter = "ALL" | NotificationCategory;
const FILTERS: Array<{ key: Filter; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "ORDER", label: "Orders" },
  { key: "SUBSCRIPTION", label: "Meal plans" },
  { key: "WALLET", label: "Wallet" },
  { key: "BROADCAST", label: "Offers" },
];
const ICON = { ORDER: Receipt, SUBSCRIPTION: Repeat, WALLET: Wallet, BROADCAST: Megaphone } as const;

function target(n: CustomerNotification): string | null {
  if (n.category === "BROADCAST") return safeDeepLink(n.data?.deepLink);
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
  const [counts, setCounts] = useState<Record<Filter, number | null>>({ ALL: null, ORDER: null, SUBSCRIPTION: null, WALLET: null, BROADCAST: null });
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
      BROADCAST: results[4].status === "fulfilled" ? results[4].value.unreadCount : null,
    });
  }, []);
  useEffect(() => { void loadCounts(); }, [loadCounts]);

  const applyCounts = (r: NotificationReadResult) => {
    if (r.unreadByCategory) {
      setCounts({ ALL: r.unreadCount, ORDER: r.unreadByCategory.ORDER, SUBSCRIPTION: r.unreadByCategory.SUBSCRIPTION, WALLET: r.unreadByCategory.WALLET, BROADCAST: r.unreadByCategory.BROADCAST ?? 0 });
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

  const groups: Array<{ label: string; items: CustomerNotification[] }> = [];
  for (const n of list.items) {
    const label = dayLabel(n.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(n);
    else groups.push({ label, items: [n] });
  }
  const total = filter === "ALL" ? counts.ALL ?? 0 : counts[filter] ?? 0;
  return (
    <div className="fb-rise max-w-3xl mx-auto">
      <PageHeader
        title="Notifications"
        subtitle={total > 0 ? `${total} unread${filter === "ALL" ? "" : " here"}` : "Updates on your orders, meal plans, wallet and offers."}
        action={total > 0 ? (
          <button type="button" onClick={() => void markAll()} disabled={marking} className="shrink-0 inline-flex items-center gap-2 h-10 px-4 sm:px-5 rounded-full bg-[#EEFBF4] text-[#0C4A38] text-sm font-bold hover:bg-[#dff6ea] disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
            <CheckCheck size={17} /> {marking ? "Marking…" : filter === "ALL" ? "Mark all read" : "Mark these read"}
          </button>
        ) : undefined}
      />

      <div className="mb-6">
        <Pills label="Notification categories" items={FILTERS.map((f) => ({ key: f.key, label: f.label, badge: counts[f.key] }))} value={filter} onChange={setFilter} />
      </div>

      <div role="tabpanel">
        {list.loading ? <SkeletonList rows={6} /> : list.error && !list.items.length ? <ErrorState message={list.error} onRetry={list.reload} /> : !list.items.length ? (
          <EmptyState icon={Bell} title="You are all caught up" text="Order updates, meal plan reminders and wallet activity will land here." />
        ) : (
          <>
            <div className="flex flex-col gap-5">
              {groups.map((g) => (
                <div key={g.label}>
                  <p className="px-1 mb-2 text-sm font-bold text-slate-500">{g.label}</p>
                  <Card className="divide-y divide-slate-100/80 overflow-hidden">
                    {g.items.map((n) => {
                      const Icon = ICON[n.category] ?? Bell;
                      const href = target(n);
                      const body = (
                        <div className={`flex items-start gap-3 sm:gap-4 px-4 sm:px-5 py-4 ${n.isRead ? "" : "bg-[#F6FCF9]"}`}>
                          <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${n.isRead ? "bg-slate-100 text-slate-400" : "bg-[#EEFBF4] text-[#12865F]"}`}><Icon size={19} /></span>
                          <div className="min-w-0 flex-1">
                            <p className={`font-semibold leading-snug ${n.isRead ? "text-slate-600" : "text-[#0D1B1E]"}`}>{n.title}</p>
                            <p className="text-sm text-slate-500 mt-0.5 break-words">{n.body}</p>
                            <p className="text-xs text-slate-400 mt-1.5">{new Date(n.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</p>
                          </div>
                          {!n.isRead ? <span role="img" aria-label="Unread" className="w-2.5 h-2.5 rounded-full bg-[#12865F] mt-2 shrink-0" /> : null}
                        </div>
                      );
                      return href || !n.isRead ? (
                        <button key={n.id} type="button" onClick={() => open(n, href)} className="block w-full text-left hover:bg-[#EEFBF4]/60 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#12865F]">{body}</button>
                      ) : <div key={n.id}>{body}</div>;
                    })}
                  </Card>
                </div>
              ))}
            </div>
            <LoadMore hasMore={list.hasMore} loading={list.more} onClick={() => void list.loadMore()} />
          </>
        )}
      </div>
      {toast.node}
    </div>
  );
}
