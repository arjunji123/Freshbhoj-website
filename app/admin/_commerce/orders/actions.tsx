"use client";
import { useRef, useState, type ReactNode } from "react";
import { adminCache, useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { AdminApiError, adminGet, adminPost } from "../../../../lib/admin/adminApi";
import { useAdminAuth } from "../../../../lib/admin/AdminAuthProvider";
import { NEXT_ORDER_STATUS, ORDER_STATUS_LABEL, type OrderDetail, type OrderStatus, type PaymentMethod, type PaymentStatus, type RefundResult } from "../../../../lib/admin/api/orders";
import { formatMoney } from "../../../../lib/admin/format";
import { partnersApi, type DeliveryPartner } from "../../../../lib/admin/api/ops";
import type { Paged } from "../../../../lib/admin/adminApi";
import { Button, ConfirmDialog, FormField, Input, Modal, Select, Skeleton, Textarea } from "../../_ui";
import { CheckRow, Note } from "../shared";

export type OrderAction = "advance" | "cancel" | "refund" | "note" | "assign";
/** The minimum an action needs to know about an order (rows and the detail both fit). */
export interface OrderRef {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
}
export const canCancel = (s: OrderStatus) => s === "PENDING_PAYMENT" || s === "SCHEDULED" || s === "PLACED" || s === "ACCEPTED" || s === "PREPARING";
export const canRefund = (o: Pick<OrderRef, "paymentStatus">) => o.paymentStatus === "PAID" || o.paymentStatus === "REFUNDED";
export const nextStatus = (s: OrderStatus) => NEXT_ORDER_STATUS[s] ?? null;

const refresh = () => ["orders", "payments"];

/** One hook owns every order mutation dialog, so the table row menu and the drawer share the same flows. */
export function useOrderActions() {
  const [st, setSt] = useState<{ kind: OrderAction; order: OrderRef } | null>(null);
  const { can } = useAdminAuth();
  const close = () => setSt(null);
  const dialogs: ReactNode = st && (
    <>
      {st.kind === "advance" && <AdvanceDialog order={st.order} onClose={close} />}
      {st.kind === "cancel" && <CancelDialog order={st.order} onClose={close} />}
      {st.kind === "refund" && <RefundDialog order={st.order} onClose={close} />}
      {st.kind === "assign" && <AssignDialog order={st.order} onClose={close} />}
      {st.kind === "note" && <NoteDialog order={st.order} onClose={close} />}
    </>
  );
  /** Role gates for the UI (the API enforces the same): `write` = notes/status/cancel/assign, `refund` = money. */
  return { open: (kind: OrderAction, order: OrderRef) => setSt({ kind, order }), dialogs, write: can("orders:write"), refund: can("orders:money") };
}

// A 409 usually means the order moved under us: refresh so the UI shows the truth.
const onStale = () => adminCache.invalidate("orders");
/** On a 409 (state changed under us) close the dialog: its content is out of date, the refreshed order is behind it. */
const closeOn409 = (onClose: () => void) => (e: unknown) => {
  if (e instanceof AdminApiError && e.status === 409) onClose();
  throw e;
};

function AdvanceDialog({ order, onClose }: { order: OrderRef; onClose: () => void }) {
  const next = nextStatus(order.status);
  const m = useAdminMutation((v: { note?: string }) => adminPost(`/admin/orders/${order.id}/status`, { status: next, note: v.note }), {
    successMessage: `${order.orderNumber} moved to ${next ? ORDER_STATUS_LABEL[next] : ""}`,
    invalidate: refresh(),
    onError: onStale,
  });
  if (!next) return null;
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={`Move ${order.orderNumber} to ${ORDER_STATUS_LABEL[next]}?`}
      confirmLabel={`Mark ${ORDER_STATUS_LABEL[next].toLowerCase()}`}
      reason
      reasonLabel="Note (optional)"
      description={
        <div className="space-y-2">
          <p>
            Forces the order from <b>{ORDER_STATUS_LABEL[order.status]}</b> to <b>{ORDER_STATUS_LABEL[next]}</b> on behalf of the kitchen. The customer is notified like a normal status change and the step is logged as an admin action.
          </p>
          {next === "DELIVERED" && <Note tone="warn">Marking delivered also marks the order as paid (cash is treated as collected).</Note>}
        </div>
      }
      onConfirm={(note) => m.mutateAsync({ note }).catch(closeOn409(onClose))}
    />
  );
}

function CancelDialog({ order, onClose }: { order: OrderRef; onClose: () => void }) {
  const [refund, setRefund] = useState(true);
  const m = useAdminMutation((v: { reason?: string }) => adminPost(`/admin/orders/${order.id}/cancel`, { reason: v.reason, refund }), {
    successMessage: `${order.orderNumber} cancelled`,
    invalidate: refresh(),
    onError: onStale,
  });
  const walletPaid = order.paymentMethod === "WALLET" && order.paymentStatus === "PAID";
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      tone="danger"
      title={`Cancel ${order.orderNumber}?`}
      confirmLabel="Cancel order"
      cancelLabel="Keep order"
      reason="required"
      reasonLabel="Reason for cancelling"
      description={
        <div className="space-y-3">
          <p>The order moves to Cancelled for good. The customer sees your reason, and any FreshBhoj Coins they spent and the coupon use are always given back.</p>
          <CheckRow
            checked={refund}
            onChange={setRefund}
            label="Return the payment to the customer"
            hint={
              walletPaid ? (
                <>
                  Paid from the wallet: <b>{formatMoney(order.totalAmount)}</b> is credited back to their wallet immediately.
                </>
              ) : order.paymentStatus === "PAID" ? (
                <>
                  Paid by <b>{order.paymentMethod}</b>. Nothing is credited automatically for this payment method; the order is only marked Refunded. Use <b>Refund</b> afterwards to credit their wallet if money was actually collected.
                </>
              ) : (
                <>No payment was captured ({order.paymentStatus.toLowerCase()}), so there is nothing to return.</>
              )
            }
          />
        </div>
      }
      onConfirm={(reason) => m.mutateAsync({ reason }).catch(closeOn409(onClose))}
    />
  );
}

function RefundDialog({ order, onClose }: { order: OrderRef; onClose: () => void }) {
  const q = useAdminQuery<OrderDetail>(`orders/detail/${order.id}`, (signal) => adminGet(`/admin/orders/${order.id}`, undefined, { signal }), { staleTime: 0 });
  const pay = q.data?.payment;
  const left = pay?.refundableAmount ?? 0;
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  // WALLET credits the customer wallet; MANUAL records a "refund owed" (no payment gateway exists: ops pays it back by UPI/bank).
  const [to, setTo] = useState<"WALLET" | "MANUAL">("WALLET");
  const key = useRef<string>("");
  // One idempotency key per distinct submission. Editing the form means a different request, so it gets a fresh key;
  // a retry of the same request (e.g. after a dropped connection) reuses the key and can never credit twice.
  const keyFor = () => (key.current ||= crypto.randomUUID());
  const edit = (fn: () => void) => {
    key.current = "";
    fn();
  };
  const n = Number(amount);
  const err = !amount ? null : !Number.isInteger(n) || n < 1 ? "Enter a whole number of rupees" : n > left ? `Only ${formatMoney(left)} can still be refunded` : null;
  const m = useAdminMutation((v: { amount: number; reason: string; idempotencyKey: string }) => adminPost<RefundResult>(`/admin/orders/${order.id}/refund`, { ...v, to }), {
    successMessage: (r) => (r.replay ? "This refund was already recorded: nothing was done twice" : r.to === "MANUAL" ? `${formatMoney(r.amount)} marked as refund owed` : `${formatMoney(r.amount)} credited to the customer's wallet`),
    invalidate: refresh(),
    onError: onStale,
  });
  const ok = !!pay && left > 0 && !err && !!amount && reason.trim().length > 0;
  const go = async () => {
    try {
      await m.mutateAsync({ amount: n, reason: reason.trim(), idempotencyKey: keyFor() });
      onClose();
    } catch {
      /* toasted; the form stays so a retry reuses the same key */
    }
  };
  return (
    <Modal
      open
      onClose={m.loading ? () => {} : onClose}
      size="sm"
      title={`Refund ${order.orderNumber}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={m.loading}>
            Cancel
          </Button>
          <Button variant="primary" onClick={go} loading={m.loading} disabled={!ok}>
            {ok ? (to === "MANUAL" ? `Mark ${formatMoney(n)} owed` : `Refund ${formatMoney(n)}`) : to === "MANUAL" ? "Mark refund owed" : "Refund"}
          </Button>
        </>
      }
    >
      {q.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      ) : q.error || !pay ? (
        <Note tone="danger">Could not load the payment details: {q.error?.message ?? "unknown error"}</Note>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#F6F8F7] p-3 text-center">
            {[
              ["Paid", pay.paidAmount],
              ["Refunded", pay.refundedAmount],
              ["Refundable", left],
            ].map(([l, v]) => (
              <div key={l as string}>
                <div className="text-[11.5px] font-semibold uppercase tracking-wide text-[#8A9791]">{l}</div>
                <div className="mt-0.5 text-[15px] font-bold tabular-nums">{formatMoney(v as number)}</div>
              </div>
            ))}
          </div>
          {left <= 0 ? (
            <Note tone="warn">This order has already been fully refunded.</Note>
          ) : (
            <>
              <fieldset className="space-y-2">
                <legend className="mb-1 text-[13px] font-semibold text-[#2B3A35]">Refund to</legend>
                {([
                  ["WALLET", "FreshBhoj wallet", "Credited instantly. Best for wallet-paid orders and goodwill refunds."],
                  ["MANUAL", "Original payment (pay manually)", "No payment gateway exists yet. This records a refund owed so the team can send it back by UPI or bank, and nothing is credited now."],
                ] as const).map(([v, label, hint]) => (
                  <label key={v} className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-[13px] ${to === v ? "border-[#12865F]/50 bg-[#F3FBF7]" : "border-[#E6ECE9] bg-white"}`}>
                    <input type="radio" name="refund-to" className="mt-0.5 accent-[#12865F]" checked={to === v} onChange={() => edit(() => setTo(v))} />
                    <span><b>{label}</b><span className="mt-0.5 block text-[12px] text-[#6B7A74]">{hint}</span></span>
                  </label>
                ))}
              </fieldset>
              <FormField label="Amount to refund (₹)" error={err} hint="Whole rupees.">
                {({ id, invalid }) => (
                  <div className="flex gap-2">
                    <Input id={id} type="number" inputMode="numeric" min={1} max={left} value={amount} invalid={invalid} onChange={(e) => edit(() => setAmount(e.target.value.replace(/\D/g, "")))} placeholder={`1 – ${left}`} data-autofocus />
                    <Button variant="secondary" onClick={() => edit(() => setAmount(String(left)))}>
                      Full {formatMoney(left)}
                    </Button>
                  </div>
                )}
              </FormField>
              <FormField label="Reason" required>
                <Textarea value={reason} onChange={(e) => edit(() => setReason(e.target.value))} maxLength={300} placeholder={to === "WALLET" ? "Shown in the customer's wallet history" : "Recorded in the audit log for the team paying it back"} />
              </FormField>
              <p className="text-[12.5px] text-[#6B7A74]">Safe to retry: each submission carries a unique key, so a repeated click or a dropped connection can never credit the customer twice.</p>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

function NoteDialog({ order, onClose }: { order: OrderRef; onClose: () => void }) {
  const [note, setNote] = useState("");
  const m = useAdminMutation((v: { note: string }) => adminPost(`/admin/orders/${order.id}/note`, v), { successMessage: "Note added", invalidate: ["orders/detail"] });
  const go = async () => {
    try {
      await m.mutateAsync({ note: note.trim() });
      onClose();
    } catch {
      /* toasted */
    }
  };
  return (
    <Modal
      open
      onClose={m.loading ? () => {} : onClose}
      size="sm"
      title={`Add note to ${order.orderNumber}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={m.loading}>
            Cancel
          </Button>
          <Button variant="primary" onClick={go} loading={m.loading} disabled={!note.trim()}>
            Add note
          </Button>
        </>
      }
    >
      <FormField label="Internal note" hint="Only the admin team sees this. It never reaches the customer or kitchen.">
        {({ id }) => <Textarea id={id} rows={4} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} data-autofocus />}
      </FormField>
    </Modal>
  );
}

function AssignDialog({ order, onClose }: { order: OrderRef; onClose: () => void }) {
  const [partnerId, setPartnerId] = useState("");
  const q = useAdminQuery<Paged<DeliveryPartner>>("partners?assign", (signal) => partnersApi.list({ isActive: true, limit: 100, sort: "name", order: "asc" }, signal), { staleTime: 0 });
  const m = useAdminMutation((id: string | null) => partnersApi.assign(order.id, id), { successMessage: (_r, id) => (id ? "Delivery partner assigned" : "Delivery partner removed"), invalidate: ["orders", "partners"] });
  const go = async (id: string | null) => {
    try {
      await m.mutateAsync(id);
      onClose();
    } catch {
      /* toasted */
    }
  };
  const items = q.data?.items ?? [];
  return (
    <Modal
      open
      onClose={m.loading ? () => {} : onClose}
      size="sm"
      title={`Delivery partner for ${order.orderNumber}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={m.loading}>Cancel</Button>
          <Button variant="primary" onClick={() => go(partnerId)} loading={m.loading} disabled={!partnerId}>Assign</Button>
        </>
      }
    >
      {q.isLoading ? (
        <Skeleton className="h-9 w-full" />
      ) : q.error ? (
        <Note tone="danger">Could not load delivery partners: {q.error.message}</Note>
      ) : items.length === 0 ? (
        <Note tone="warn">No active delivery partners. Add one under Settings, Delivery partners.</Note>
      ) : (
        <div className="space-y-3">
          <FormField label="Partner">
            {({ id }) => <Select id={id} value={partnerId} placeholder="Choose a partner" onChange={(e) => setPartnerId(e.target.value)} options={items.map((p) => ({ value: p.id, label: `${p.name} · ${p.phone}` }))} />}
          </FormField>
          <Button variant="ghost" size="sm" onClick={() => go(null)} disabled={m.loading}>Clear current assignment</Button>
        </div>
      )}
    </Modal>
  );
}
