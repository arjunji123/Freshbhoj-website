"use client";
import { useEffect, useState } from "react";
import { Ban, CheckCheck, CircleDollarSign, FileText, MessageSquarePlus, Phone, StickyNote } from "lucide-react";
import { adminGet, adminPost } from "../../../../lib/admin/adminApi";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { ACTIVE_ORDER_STATUSES, ORDER_STATUS_LABEL, type OrderDetail } from "../../../../lib/admin/api/orders";
import { formatDateTime } from "../../../../lib/admin/format";
import { Button, DateTime, Drawer, ErrorState, KeyValueGrid, Money, StatusBadge, Tabs, Timeline, cn, type TimelineItem, Can } from "../../_ui";
import { Block, DrawerSkeleton, Empty, KLink, Line, Note, ULink, pretty } from "../shared";
import { canCancel, canRefund, nextStatus, type useOrderActions } from "./actions";
import { FlagPills, OrderStatusBadge, PaymentBadge, orderFlags } from "./parts";
import OptimizedImage from "../../../Components/OptimizedImage";

type Actions = ReturnType<typeof useOrderActions>;
type Tab = "overview" | "items" | "bill" | "timeline" | "chat" | "notes" | "money";

const TL_TONE: Record<string, "green" | "amber" | "red" | "blue" | "gray"> = { PLACED: "amber", ACCEPTED: "blue", PREPARING: "blue", OUT_FOR_DELIVERY: "blue", DELIVERED: "green", CANCELLED: "red", PENDING_PAYMENT: "gray" };

/** Opens the printable invoice in a new tab through a short-lived signed link. */
async function openInvoice(orderId: string) {
  const tab = window.open("", "_blank");
  try {
    const { path } = await adminPost<{ path: string }>(`/admin/orders/${orderId}/invoice-link`);
    const url = `${process.env.NEXT_PUBLIC_BASE_URL ?? ""}/api/v1${path}`;
    if (tab) tab.location.href = url;
    else window.location.href = url;
  } catch {
    tab?.close();
    window.alert("Could not open the invoice. Please try again.");
  }
}

export function OrderDrawer({ id, onClose, actions }: { id: string | null; onClose: () => void; actions: Actions }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [lastId, setLastId] = useState(id);
  if (id !== lastId) {
    setLastId(id);
    setTab("overview");
  }
  const q = useAdminQuery<OrderDetail>(id ? `orders/detail/${id}` : null, (signal) => adminGet(`/admin/orders/${id}`, undefined, { signal }), { keepPreviousData: false, staleTime: 5_000 });
  const o = q.data && q.data.id === id ? q.data : undefined;
  // Live-refresh an open active order every 30s.
  useEffect(() => {
    if (!o || !ACTIVE_ORDER_STATUSES.includes(o.status)) return;
    const t = setInterval(() => void q.refetch(), 30_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [o?.status, o?.id]);

  const next = o ? nextStatus(o.status) : null;
  const ref = o && { id: o.id, orderNumber: o.orderNumber, status: o.status, totalAmount: o.bill.total, paymentMethod: o.paymentMethod, paymentStatus: o.paymentStatus };
  const flags = o ? orderFlags({ status: o.status, eta: { etaMinutes: o.etaMinutes, expectedAt: new Date(new Date(o.placedAt ?? o.createdAt).getTime() + o.etaMinutes * 60000).toISOString() }, placedAt: o.placedAt, createdAt: o.createdAt, type: o.type, scheduledFor: o.scheduledFor }) : [];

  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      width="xl"
      title={o ? `Order ${o.orderNumber}` : "Order"}
      description={o ? <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">{o.type === "scheduled" ? "Scheduled" : "Instant"} · placed <DateTime value={o.placedAt ?? o.createdAt} /></span> : undefined}
      headerExtra={o && <OrderStatusBadge status={o.status} />}
      footer={
        o && ref ? (
          <>
            {actions.write && (
              <Button variant="ghost" onClick={() => actions.open("note", ref)} leftIcon={<MessageSquarePlus className="h-4 w-4" />} className="sm:mr-auto">
                Add note
              </Button>
            )}
            {o.status === "DELIVERED" && (
              <Button variant="secondary" onClick={() => void openInvoice(o.id)} leftIcon={<FileText className="h-4 w-4" />}>
                Invoice
              </Button>
            )}
            {actions.refund && canRefund(o) && (
              <Button variant="secondary" onClick={() => actions.open("refund", ref)} leftIcon={<CircleDollarSign className="h-4 w-4" />} disabled={o.payment.refundableAmount <= 0} title={o.payment.refundableAmount <= 0 ? "Fully refunded" : undefined}>
                Refund
              </Button>
            )}
            {actions.write && canCancel(o.status) && (
              <Button variant="dangerSoft" onClick={() => actions.open("cancel", ref)} leftIcon={<Ban className="h-4 w-4" />}>
                Cancel order
              </Button>
            )}
            {actions.write && next && (
              <Button variant="primary" onClick={() => actions.open("advance", ref)} leftIcon={<CheckCheck className="h-4 w-4" />}>
                Mark {ORDER_STATUS_LABEL[next].toLowerCase()}
              </Button>
            )}
          </>
        ) : undefined
      }
    >
      {q.error && !o ? (
        <ErrorState message={q.error.message} onRetry={q.refetch} />
      ) : !o ? (
        <DrawerSkeleton />
      ) : (
        <div className="flex flex-col gap-4">
          {flags.length > 0 && (
            <Note tone="warn" className="flex items-center gap-2">
              <FlagPills flags={flags} />
              <span>This order needs attention.</span>
            </Note>
          )}
          {o.status === "PENDING_PAYMENT" && <Note>Awaiting payment. It cannot be advanced until the customer pays; it can only be cancelled.</Note>}
          <Tabs
            ariaLabel="Order sections"
            value={tab}
            onChange={(t) => setTab(t as Tab)}
            items={[
              { id: "overview", label: "Overview" },
              { id: "items", label: "Items", count: o.items.length },
              { id: "bill", label: "Bill" },
              { id: "timeline", label: "Timeline", count: o.timeline.length },
              { id: "chat", label: "Chat", count: o.chat.length },
              { id: "notes", label: "Notes", count: o.notes.length },
              { id: "money", label: "Money", count: o.walletTransactions.length + o.refunds.length },
            ]}
          />
          <div key={tab} className="adm-fade">
            {tab === "overview" && <Overview o={o} onAssign={() => ref && actions.open("assign", ref)} />}
            {tab === "items" && <Items o={o} />}
            {tab === "bill" && <Bill o={o} />}
            {tab === "timeline" && <TimelineTab o={o} />}
            {tab === "chat" && <Chat o={o} />}
            {tab === "notes" && <Notes o={o} onAdd={() => ref && actions.open("note", ref)} />}
            {tab === "money" && <MoneyTab o={o} />}
          </div>
        </div>
      )}
    </Drawer>
  );
}

function Overview({ o, onAssign }: { o: OrderDetail; onAssign: () => void }) {
  const a = o.address;
  const addr = a ? [a.line1, a.line2, a.landmark && `Near ${a.landmark}`, a.locality, [a.city, a.pincode].filter(Boolean).join(" "), a.state].filter(Boolean).join(", ") : "";
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Total", <Money key="t" value={o.bill.total} className="text-[18px] font-bold" />],
          ["Payment", <span key="p" className="flex flex-wrap items-center gap-1.5"><PaymentBadge status={o.paymentStatus} /></span>],
          ["Method", pretty(o.paymentMethod === "COD" ? "Cash on delivery" : o.paymentMethod)],
          ["ETA", o.type === "scheduled" && o.scheduledFor ? formatDateTime(o.scheduledFor) : `${o.etaMinutes} min`],
        ].map(([l, v]) => (
          <div key={l as string} className="rounded-xl border border-[#E6ECE9] bg-[#FAFCFB] p-3">
            <div className="text-[11.5px] font-semibold uppercase tracking-wide text-[#8A9791]">{l}</div>
            <div className="mt-1 text-[14px] font-semibold">{v}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Block title="Customer">
          <div className="text-[14.5px]"><ULink id={o.customer.id} name={o.customer.fullName || "Unnamed customer"} /></div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#5B6B65]">
            <a href={`tel:${o.customer.phone}`} className="inline-flex items-center gap-1 hover:text-[#12865F]"><Phone className="h-3.5 w-3.5" />{o.customer.phone}</a>
            {o.customer.email && <span className="break-all">{o.customer.email}</span>}
          </div>
        </Block>
        <Block title="Kitchen">
          <div className="text-[14.5px]"><KLink id={o.kitchen.id} name={o.kitchen.name} /></div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#5B6B65]">
            {o.kitchen.contactPhone && <a href={`tel:${o.kitchen.contactPhone}`} className="inline-flex items-center gap-1 hover:text-[#12865F]"><Phone className="h-3.5 w-3.5" />{o.kitchen.contactPhone}</a>}
            {o.kitchen.locality && <span>{o.kitchen.locality}</span>}
          </div>
        </Block>
        <Block title="Delivery address">
          {a ? (
            <>
              <div className="mb-1 text-[12px] font-semibold uppercase text-[#8A9791]">{a.customLabel || a.label}</div>
              <p className="text-[13.5px] leading-relaxed">{addr}</p>
              {(a.receiverName || a.receiverPhone) && <p className="mt-1.5 text-[13px] text-[#5B6B65]">Receiver: {[a.receiverName, a.receiverPhone].filter(Boolean).join(" · ")}</p>}
            </>
          ) : (
            <span className="text-[#8A9791]">No address on file</span>
          )}
        </Block>
        <Block title="Delivery partner">
          {o.deliveryPartner ? (
            <>
              <div className="text-[14.5px] font-semibold">{o.deliveryPartner.name}</div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 text-[13px] text-[#5B6B65]">
                <a href={`tel:${o.deliveryPartner.phone}`} className="inline-flex items-center gap-1 hover:text-[#12865F]"><Phone className="h-3.5 w-3.5" />{o.deliveryPartner.phone}</a>
                {o.deliveryPartner.vehicleNumber && <span>{o.deliveryPartner.vehicleNumber}</span>}
              </div>
            </>
          ) : (
            <span className="text-[#8A9791]">Not assigned yet</span>
          )}
          {o.status !== "DELIVERED" && o.status !== "CANCELLED" && (
            <Can perm="ops:write"><div className="mt-2"><Button size="sm" variant="secondary" onClick={onAssign}>{o.deliveryPartner ? "Change partner" : "Assign partner"}</Button></div></Can>
          )}
        </Block>
      </div>
      <KeyValueGrid
        columns={3}
        items={[
          { label: "Placed", value: <DateTime value={o.placedAt ?? o.createdAt} /> },
          { label: "Accepted", value: o.acceptedAt ? <DateTime value={o.acceptedAt} /> : null },
          { label: o.status === "CANCELLED" ? "Cancelled" : "Delivered", value: o.status === "CANCELLED" ? (o.cancelledAt ? <DateTime value={o.cancelledAt} /> : null) : o.deliveredAt ? <DateTime value={o.deliveredAt} /> : null },
        ]}
      />
      {o.orderNotes && <Note>Customer note: {o.orderNotes}</Note>}
      {o.cancelReason && <Note tone="danger">Cancelled: {o.cancelReason}</Note>}
      {o.reviews.length > 0 && (
        <Block title="Review">
          {o.reviews.map((r) => (
            <div key={r.id} className="text-[13.5px]">
              <b>{"★".repeat(r.rating)}</b> <span className="text-[#8A9791]">{r.rating}/5</span> {r.isHidden && <StatusBadge status="REMOVED" label="Hidden" />}
              {r.comment && <p className="mt-1 text-[#4A5A54]">{r.comment}</p>}
            </div>
          ))}
        </Block>
      )}
    </div>
  );
}

function Items({ o }: { o: OrderDetail }) {
  return (
    <div className="flex flex-col gap-2.5">
      {o.items.map((i) => (
        <div key={i.id} className="flex gap-3 rounded-xl border border-[#E6ECE9] p-3">
          {i.imageUrl ? <OptimizedImage src={i.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-lg bg-[#EEF2F0] object-cover" onError={(e) => ((e.currentTarget.style.visibility = "hidden"))} /> : <div className="h-14 w-14 shrink-0 rounded-lg bg-[#EEF2F0]" />}
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 font-semibold">{i.name}</div>
              <Money value={i.lineTotal} className="shrink-0 font-bold" />
            </div>
            <div className="text-[12.5px] text-[#6B7A74]">{i.quantity} × <Money value={i.unitPrice} /></div>
            {Array.isArray(i.customizations) && i.customizations.length > 0 && (
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {i.customizations.map((c, idx) => (
                  <li key={c.id ?? idx} className="rounded-full bg-[#F1F5F3] px-2 py-0.5 text-[12px] text-[#3D4D47]">
                    {[c.groupName, c.name].filter(Boolean).join(": ") || "Add-on"}
                    {(c.priceDelta ?? c.price) ? <> (+<Money value={(c.priceDelta ?? c.price) as number} />)</> : null}
                  </li>
                ))}
              </ul>
            )}
            {i.specialInstructions && <p className="mt-1.5 text-[12.5px] italic text-[#5B6B65]">&ldquo;{i.specialInstructions}&rdquo;</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

function Bill({ o }: { o: OrderDetail }) {
  const b = o.bill;
  const p = o.payment;
  return (
    <div className="flex flex-col gap-4">
      <Block title="Bill">
        <Line label="Items subtotal" value={<Money value={b.subtotal} />} />
        {b.couponDiscount > 0 && <Line label={<>Coupon{b.couponCode && <span className="ml-1.5 rounded bg-[#E6F6EF] px-1.5 py-px font-mono text-[12px] text-[#0C6446]">{b.couponCode}</span>}</>} value={<>−<Money value={b.couponDiscount} /></>} tone="pos" />}
        {b.coinsRedeemed > 0 && <Line label="FreshBhoj Coins" value={<>−<Money value={b.coinsRedeemed} /></>} tone="pos" />}
        <Line label="GST" value={<Money value={b.gst} />} />
        <Line label="Delivery fee" value={b.deliveryFee ? <Money value={b.deliveryFee} /> : "Free"} />
        {!!b.tip && <Line label="Tips (pass-through to kitchens)" value={<Money value={b.tip} />} />}
        <Line label="Total paid by customer" value={<Money value={b.total} />} strong />
        {!!b.tip && <Line label="Order revenue (excludes the tip)" value={<Money value={b.total - b.tip} />} tone="muted" />}
      </Block>
      <Block title="Payment">
        <Line label="Method" value={o.paymentMethod === "COD" ? "Cash on delivery" : o.paymentMethod} />
        <Line label="Status" value={<PaymentBadge status={o.paymentStatus} />} />
        {p.ref && <Line label="Reference" value={<span className="break-all font-mono text-[12.5px]">{p.ref}</span>} />}
        <Line label="Paid" value={<Money value={p.paidAmount} />} />
        <Line label="Refunded" value={<Money value={p.refundedAmount} />} tone={p.refundedAmount ? "neg" : "muted"} />
        {!!p.refundOwedAmount && <Line label="Refund owed (pay manually)" value={<Money value={p.refundOwedAmount} />} tone="neg" />}
        <Line label="Still refundable" value={<Money value={p.refundableAmount} />} strong />
      </Block>
    </div>
  );
}

function TimelineTab({ o }: { o: OrderDetail }) {
  const items: TimelineItem[] = o.timeline.map((e) => {
    const admin = e.note?.startsWith("[Admin]");
    return {
      id: e.id,
      title: (
        <span className="inline-flex flex-wrap items-center gap-2">
          {ORDER_STATUS_LABEL[e.status]}
          {admin && <span className="rounded bg-[#F0EAFB] px-1.5 py-px text-[11px] font-bold text-[#5B35A6]">ADMIN</span>}
        </span>
      ),
      description: e.note ? e.note.replace(/^\[Admin\]\s*/, "") : undefined,
      time: e.createdAt,
      tone: admin ? "gray" : TL_TONE[e.status] ?? "gray",
    };
  });
  return items.length ? <Timeline items={items} /> : <Empty>No status events yet.</Empty>;
}

function Chat({ o }: { o: OrderDetail }) {
  if (!o.chat.length) return <Empty>No messages between the customer and kitchen.</Empty>;
  return (
    <div className="flex flex-col gap-2">
      {o.chat.map((m) => {
        const mine = m.sender === "KITCHEN";
        return (
          <div key={m.id} className={cn("flex max-w-[86%] flex-col", mine ? "self-end items-end" : "self-start items-start")}>
            <div className={cn("rounded-2xl px-3.5 py-2 text-[13.5px] leading-snug", mine ? "rounded-br-md bg-[#E6F6EF] text-[#0C4A38]" : "rounded-bl-md bg-[#F1F5F3] text-[#1F2D28]")}>{m.body}</div>
            <div className="mt-0.5 text-[11.5px] text-[#8A9791]">{pretty(m.sender)} · {formatDateTime(m.createdAt).replace(/ IST$/, "")}</div>
          </div>
        );
      })}
    </div>
  );
}

function Notes({ o, onAdd }: { o: OrderDetail; onAdd: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <Button perm="orders:write" variant="soft" onClick={onAdd} leftIcon={<StickyNote className="h-4 w-4" />} className="self-start">
        Add note
      </Button>
      {o.notes.length === 0 ? (
        <Empty>No internal notes yet.</Empty>
      ) : (
        o.notes.map((n) => (
          <div key={n.id} className="rounded-xl border border-[#F3E0B0] bg-[#FFFBEF] p-3">
            <p className="whitespace-pre-wrap break-words text-[13.5px]">{n.note}</p>
            <DateTime value={n.at} className="mt-1 block text-[12px] text-[#8A9791]" />
          </div>
        ))
      )}
    </div>
  );
}

function MoneyTab({ o }: { o: OrderDetail }) {
  return (
    <div className="flex flex-col gap-4">
      <Block title="Wallet transactions" right={<span className="text-[12px] text-[#8A9791]">{o.walletTransactions.length}</span>}>
        {o.walletTransactions.length === 0 ? (
          <Empty>No wallet movement for this order.</Empty>
        ) : (
          <ul className="divide-y divide-[#EEF2F0]">
            {o.walletTransactions.map((t) => (
              <li key={t.id} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold">{pretty(t.reason)}</div>
                  {t.description && <div className="truncate text-[12.5px] text-[#6B7A74]">{t.description}</div>}
                  <DateTime value={t.createdAt} className="text-[12px] text-[#8A9791]" />
                </div>
                <span className={cn("shrink-0 font-bold tabular-nums", t.type === "CREDIT" ? "text-[#0C6446]" : "text-[#B42323]")}>{t.type === "CREDIT" ? "+" : "−"}<Money value={t.amountRs} /></span>
              </li>
            ))}
          </ul>
        )}
      </Block>
      <Block title="Admin refunds" right={<span className="text-[12px] text-[#8A9791]">{o.refunds.length}</span>}>
        {o.refunds.length === 0 ? (
          <Empty>No manual refunds were issued.</Empty>
        ) : (
          <ul className="divide-y divide-[#EEF2F0]">
            {o.refunds.map((r, i) => (
              <li key={i} className="py-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-[13.5px] font-semibold">{r.to === "MANUAL" ? "Refund owed (pay manually)" : `Refund to ${pretty(r.to)}`}</div>
                  <Money value={r.amount} className="font-bold" />
                </div>
                <div className="text-[12.5px] text-[#5B6B65]">{r.reason}</div>
                <div className="mt-0.5 text-[12px] text-[#8A9791]">
                  <DateTime value={r.at} /> · refunded in total <Money value={r.refundedTotal} /> · <Money value={r.remainingRefundable} /> left
                </div>
              </li>
            ))}
          </ul>
        )}
      </Block>
    </div>
  );
}
