"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Coins, Lock, MoreHorizontal, Save, Smartphone, Wallet } from "lucide-react";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { usersApi, type UpdateUserBody, type UserDetail } from "../../../../lib/admin/api/users";
import { humanize, prettyPhone } from "../../../../lib/admin/text";
import { Button, Card, DateTime, Drawer, EmptyState, ErrorState, FormField, Input, KeyValueGrid, MenuList, Modal, Money, Popover, StatusBadge, Tabs, Textarea, type TabItem } from "../../_ui";
import { Callout, DrawerSkeleton, MiniStat, MiniStatGrid, Section } from "../../_ui/detail";
import { EntityActivity } from "../../_ui/EntityActivity";
import { KitchenLink } from "../../_ui/links";
import { Thumb, initials } from "../../_ui/media";
import type { UserLite, useUserActions } from "./userActions";

type Actions = ReturnType<typeof useUserActions>;

const TABS: TabItem[] = [
  { id: "profile", label: "Profile" },
  { id: "orders", label: "Orders" },
  { id: "wallet", label: "Wallet & coins" },
  { id: "addresses", label: "Addresses" },
  { id: "subs", label: "Subscriptions" },
  { id: "referral", label: "Referral" },
  { id: "devices", label: "Devices" },
  { id: "activity", label: "Activity" },
];

export function toLite(d: UserDetail): UserLite {
  return { id: d.profile.id, name: d.profile.fullName, phone: d.profile.phone, status: d.profile.status, role: d.profile.role };
}

export function UserDrawer({ id, onClose, actions }: { id: string | null; onClose: () => void; actions: Actions }) {
  const [tab, setTab] = useState("profile");
  const q = useAdminQuery<UserDetail>(id ? `users/detail/${id}` : null, (signal) => usersApi.detail(id!, signal), { staleTime: 5_000 });
  const d = q.data && q.data.profile.id === id ? q.data : undefined;
  const lite = d ? toLite(d) : null;
  const tabs = TABS.map((t) => (t.id === "orders" && d ? { ...t, count: d.orders.total } : t.id === "subs" && d ? { ...t, count: d.subscriptions.length } : t.id === "addresses" && d ? { ...t, count: d.addresses.length } : t));

  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      width="xl"
      title={d ? d.profile.fullName || "Unnamed customer" : "Customer"}
      description={d ? prettyPhone(d.profile.phone) : undefined}
      headerExtra={
        lite && (
          <Popover
            label="Customer actions"
            width={230}
            trigger={({ toggle, ref, props }) => (
              <Button ref={ref} size="sm" variant="secondary" onClick={toggle} rightIcon={<MoreHorizontal className="h-4 w-4" />} {...props}>
                Actions
              </Button>
            )}
          >
            {(close) => <MenuList close={close} items={actions.menu(lite)} />}
          </Popover>
        )
      }
    >
      {q.error && !d ? (
        <ErrorState message={q.error.message} onRetry={q.refetch} />
      ) : !d ? (
        <DrawerSkeleton />
      ) : (
        <div className="space-y-4">
          <Header d={d} actions={actions} />
          <Tabs items={tabs} value={tab} onChange={setTab} ariaLabel="Customer sections" />
          <div key={tab} className="adm-fade pb-2">
            {tab === "profile" && <ProfileTab d={d} />}
            {tab === "orders" && <OrdersTab d={d} />}
            {tab === "wallet" && <WalletTab d={d} />}
            {tab === "addresses" && <AddressesTab d={d} />}
            {tab === "subs" && <SubsTab d={d} />}
            {tab === "referral" && <ReferralTab d={d} />}
            {tab === "devices" && <DevicesTab d={d} />}
            {tab === "activity" && (
              <Card title="Admin actions on this customer">
                <EntityActivity entityId={d.profile.id} cacheKey="users" />
              </Card>
            )}
          </div>
        </div>
      )}
    </Drawer>
  );
}

function Header({ d, actions }: { d: UserDetail; actions: Actions }) {
  const p = d.profile;
  const lite = toLite(d);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3.5">
        <Thumb src={p.profileImage} size={56} rounded="full" fallback={initials(p.fullName)} className="!text-[16px]" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={p.status} />
            {p.role !== "USER" && <StatusBadge status="PREMIUM" label={humanize(p.role)} tone="purple" />}
            {p.isPhoneVerified && <span className="text-[12.5px] font-semibold text-[#0C6446]">Phone verified</span>}
          </div>
          <div className="mt-1 text-[13px] text-[#5B6B65]">
            {p.email ?? "No email"} · Joined <DateTime value={p.createdAt} />
          </div>
        </div>
      </div>
      {p.role === "ADMIN" && (
        <Callout tone="info" title="Admin account is protected">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5" /> Admin-role users cannot be banned or deleted from this panel.
          </span>
        </Callout>
      )}
      {p.status === "BANNED" && (
        <Callout
          tone="danger"
          title="This customer is banned"
          actions={
            <Button size="sm" variant="secondary" onClick={() => actions.request("unban", lite)}>
              Unban
            </Button>
          }
        >
          They cannot sign in. Reasons are kept in the Activity tab.
        </Callout>
      )}
      {p.status === "DELETED" && <Callout tone="warn" title="This account was deleted and anonymised">Orders and reviews are kept for accounting. The account can no longer be edited.</Callout>}
    </div>
  );
}

function ProfileTab({ d }: { d: UserDetail }) {
  const p = d.profile;
  const [f, setF] = useState({ fullName: p.fullName ?? "", email: p.email ?? "", city: p.city ?? "", state: p.state ?? "", pincode: p.pincode ?? "" });
  const [err, setErr] = useState<string | null>(null);
  const locked = p.status === "DELETED";
  const save = useAdminMutation((b: UpdateUserBody) => usersApi.update(p.id, b), {
    successMessage: "Profile saved",
    invalidate: ["users"],
    errorMessage: false,
    onError: (e) => setErr(e.message),
    onSuccess: () => setErr(null),
  });
  const base = { fullName: p.fullName ?? "", email: p.email ?? "", city: p.city ?? "", state: p.state ?? "", pincode: p.pincode ?? "" };
  const body: UpdateUserBody = {};
  (Object.keys(f) as Array<keyof typeof f>).forEach((k) => {
    if (f[k].trim() !== base[k] && f[k].trim() !== "") body[k] = f[k].trim();
  });
  const dirty = Object.keys(body).length > 0;
  const bad = f.pincode && !/^\d{6}$/.test(f.pincode) ? "Pincode must be 6 digits." : f.fullName && f.fullName.trim().length < 2 ? "Name needs at least 2 characters." : null;
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  return (
    <div className="space-y-4">
      <MiniStatGrid>
        <MiniStat label="Orders" value={d.orders.total} />
        <MiniStat label="Total spent" value={<Money value={d.orders.totalSpent} />} />
        <MiniStat label="Wallet" value={<Money value={d.wallet.balanceRs} />} />
        <MiniStat label="Coins" value={d.coins.balance} />
        <MiniStat label="Reviews" value={d.reviewsCount} />
        <MiniStat label="Last active" value={p.lastLoginAt ? <DateTime value={p.lastLoginAt} relative /> : "Never"} />
      </MiniStatGrid>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!dirty || bad || locked) return;
          setErr(null);
          save.mutate(body);
        }}
      >
        <Section
          title="Profile"
          actions={
            <Button type="submit" size="sm" variant="primary" leftIcon={<Save className="h-4 w-4" />} loading={save.loading} disabled={!dirty || !!bad || locked}>
              Save
            </Button>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Full name">{({ id }) => <Input id={id} value={f.fullName} onChange={set("fullName")} disabled={locked} maxLength={80} />}</FormField>
            <FormField label="Email" error={err && /email/i.test(err) ? err : null}>{({ id, invalid }) => <Input id={id} type="email" value={f.email} onChange={set("email")} invalid={invalid} disabled={locked} />}</FormField>
            <FormField label="Phone (login)" hint="Customers sign in with an OTP to this number; it cannot be edited.">{({ id }) => <Input id={id} value={p.phone} disabled />}</FormField>
            <FormField label="City">{({ id }) => <Input id={id} value={f.city} onChange={set("city")} disabled={locked} maxLength={80} />}</FormField>
            <FormField label="State">{({ id }) => <Input id={id} value={f.state} onChange={set("state")} disabled={locked} maxLength={80} />}</FormField>
            <FormField label="Pincode">{({ id }) => <Input id={id} value={f.pincode} onChange={set("pincode")} disabled={locked} inputMode="numeric" maxLength={6} />}</FormField>
          </div>
          {(bad || (err && !/email/i.test(err))) && (
            <div className="mt-4">
              <Callout tone="danger">{bad ?? err}</Callout>
            </div>
          )}
        </Section>
      </form>
      <Section title="Account">
        <KeyValueGrid
          items={[
            { label: "User ID", value: <code className="break-all text-[12px]">{p.id}</code>, wide: true },
            { label: "Role", value: humanize(p.role) },
            { label: "Joined", value: <DateTime value={p.createdAt} /> },
            { label: "Last updated", value: <DateTime value={p.updatedAt} relative /> },
            { label: "Favourites", value: `${d.favourites.meals} dishes · ${d.favourites.kitchensFollowed} kitchens followed` },
            { label: "Saved payment methods", value: `${d.savedPaymentMethods.cards} cards · ${d.savedPaymentMethods.upiIds} UPI IDs` },
          ]}
        />
        {d.ownedKitchens.length > 0 && (
          <div className="mt-4 border-t border-[#EEF2F0] pt-3 text-[13.5px]">
            Owns kitchen listing{d.ownedKitchens.length > 1 ? "s" : ""}: {d.ownedKitchens.map((k, i) => (
              <span key={k.id}>
                {i > 0 && ", "}
                <KitchenLink id={k.id}>{k.name}</KitchenLink>
              </span>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

function OrdersTab({ d }: { d: UserDetail }) {
  const o = d.orders;
  return (
    <div className="space-y-4">
      <MiniStatGrid>
        <MiniStat label="Orders" value={o.total} />
        <MiniStat label="Delivered" value={o.delivered} tone="good" />
        <MiniStat label="Cancelled" value={o.cancelled} tone={o.cancelled ? "warn" : "default"} />
        <MiniStat label="In progress" value={o.inProgress} />
        <MiniStat label="Total spent" value={<Money value={o.totalSpent} />} />
        <MiniStat label="Avg order value" value={<Money value={o.avgOrderValue} />} />
      </MiniStatGrid>
      <Section title="Recent orders" actions={<Link href={`/admin/orders?userId=${d.profile.id}`} className="text-[13px] font-semibold text-[#12865F] hover:underline">All orders</Link>}>
        {o.recent.length === 0 ? (
          <p className="text-[13.5px] text-[#6B7A74]">No orders yet.</p>
        ) : (
          <ul className="-my-2 divide-y divide-[#EEF2F0]">
            {o.recent.map((r) => (
              <li key={r.id} className="py-2.5 text-[13.5px]">
                <div className="flex items-center gap-2.5">
                  <span className="font-semibold">{r.orderNumber}</span>
                  <StatusBadge status={r.status} />
                  <Money value={r.totalAmount} className="ml-auto font-semibold" />
                </div>
                <div className="mt-1 flex items-center justify-between gap-3 text-[12.5px] text-[#6B7A74]">
                  <span className="min-w-0 truncate">
                    {r.kitchen ? <KitchenLink id={r.kitchen.id}>{r.kitchen.name}</KitchenLink> : "—"} · {r.paymentMethod ? humanize(r.paymentMethod) : "—"} · {humanize(r.paymentStatus)}
                  </span>
                  <DateTime value={r.createdAt} relative className="shrink-0 text-[#8A9791]" />
                </div>
              </li>
            ))}
          </ul>
        )}
        {o.total > o.recent.length && <p className="mt-3 text-[12.5px] text-[#6B7A74]">Showing the latest {o.recent.length} of {o.total}.</p>}
      </Section>
    </div>
  );
}

function WalletTab({ d }: { d: UserDetail }) {
  const [dlg, setDlg] = useState<"wallet" | "coins" | null>(null);
  const locked = d.profile.status === "DELETED";
  const w = d.wallet;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-[#E6ECE9] bg-[#FAFCFB] p-4">
          <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wide text-[#8A9791]">
            <Wallet className="h-4 w-4" /> Wallet balance
          </div>
          <div className="mt-1 text-[26px] font-bold tabular-nums"><Money value={w.balanceRs} /></div>
          {w.pendingWithdrawals > 0 && <div className="text-[12.5px] text-[#8A5A00]">{w.pendingWithdrawals} withdrawal(s) pending</div>}
          <Button size="sm" className="mt-3" onClick={() => setDlg("wallet")} disabled={locked}>
            Adjust wallet
          </Button>
        </div>
        <div className="rounded-xl border border-[#E6ECE9] bg-[#FAFCFB] p-4">
          <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wide text-[#8A9791]">
            <Coins className="h-4 w-4" /> FreshBhoj Coins
          </div>
          <div className="mt-1 text-[26px] font-bold tabular-nums">{d.coins.balance.toLocaleString("en-IN")}</div>
          <Button size="sm" className="mt-3" onClick={() => setDlg("coins")} disabled={locked}>
            Adjust coins
          </Button>
        </div>
      </div>
      <Section title="Wallet ledger (latest 10)">
        {w.recentTransactions.length === 0 ? (
          <p className="text-[13.5px] text-[#6B7A74]">No wallet activity.</p>
        ) : (
          <ul className="-my-2 divide-y divide-[#EEF2F0]">
            {w.recentTransactions.map((t) => (
              <li key={t.id} className="flex items-start gap-3 py-2.5 text-[13.5px]">
                <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${t.type === "CREDIT" ? "bg-[#E6F6EF] text-[#0C6446]" : "bg-[#FDECEC] text-[#B42323]"}`}>{t.type === "CREDIT" ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{t.description || humanize(t.reason)}</div>
                  <DateTime value={t.createdAt} className="text-[12px] text-[#8A9791]" />
                </div>
                <span className={`shrink-0 font-semibold tabular-nums ${t.type === "CREDIT" ? "text-[#0C6446]" : "text-[#B42323]"}`}>
                  {t.type === "CREDIT" ? "+" : "−"}
                  <Money value={t.amountRs} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Coin history (latest 10)">
        {d.coins.recentTransactions.length === 0 ? (
          <p className="text-[13.5px] text-[#6B7A74]">No coin activity.</p>
        ) : (
          <ul className="-my-2 divide-y divide-[#EEF2F0]">
            {d.coins.recentTransactions.map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-2.5 text-[13.5px]">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{humanize(t.reason)}</div>
                  <DateTime value={t.createdAt} className="text-[12px] text-[#8A9791]" />
                </div>
                <span className={`font-semibold tabular-nums ${t.amount >= 0 ? "text-[#0C6446]" : "text-[#B42323]"}`}>{t.amount > 0 ? "+" : ""}{t.amount}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <AdjustDialog kind={dlg} d={d} onClose={() => setDlg(null)} />
    </div>
  );
}

function AdjustDialog({ kind, d, onClose }: { kind: "wallet" | "coins" | null; d: UserDetail; onClose: () => void }) {
  return kind ? <AdjustBody key={kind} kind={kind} d={d} onClose={onClose} /> : null;
}

function AdjustBody({ kind, d, onClose }: { kind: "wallet" | "coins"; d: UserDetail; onClose: () => void }) {
  const isWallet = kind === "wallet";
  const [dir, setDir] = useState<"add" | "remove">("add");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const n = Number(amount);
  const max = 100000;
  const balance = isWallet ? d.wallet.balanceRs : d.coins.balance;
  const amountErr = amount && (!Number.isInteger(n) || n < 1 || n > max) ? `Whole number between 1 and ${max.toLocaleString("en-IN")}.` : amount && dir === "remove" && n > balance ? `Only ${balance.toLocaleString("en-IN")} available.` : null;
  const ok = Number.isInteger(n) && n >= 1 && n <= max && reason.trim().length >= 5 && !amountErr;
  const m = useAdminMutation(
    async () => {
      if (isWallet) await usersApi.walletAdjust(d.profile.id, { amount: n, type: dir === "add" ? "CREDIT" : "DEBIT", reason: reason.trim() });
      else await usersApi.coinsAdjust(d.profile.id, { coins: dir === "add" ? n : -n, reason: reason.trim() });
    },
    { successMessage: isWallet ? "Wallet updated" : "Coins updated", invalidate: ["users"], onSuccess: onClose },
  );
  const after = balance + (dir === "add" ? 1 : -1) * (Number.isFinite(n) ? n : 0);
  return (
    <Modal
      open
      onClose={m.loading ? () => {} : onClose}
      size="sm"
      title={isWallet ? "Adjust wallet" : "Adjust coins"}
      description={`${d.profile.fullName || d.profile.phone} · current ${isWallet ? "balance" : "coins"}: ${isWallet ? "₹" : ""}${balance.toLocaleString("en-IN")}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={m.loading}>Cancel</Button>
          <Button variant={dir === "remove" ? "danger" : "primary"} loading={m.loading} disabled={!ok} onClick={() => m.mutate()}>
            {dir === "add" ? (isWallet ? "Credit wallet" : "Grant coins") : isWallet ? "Debit wallet" : "Deduct coins"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div role="radiogroup" aria-label="Direction" className="grid grid-cols-2 gap-1 rounded-xl bg-[#EEF2F0] p-1">
          {(["add", "remove"] as const).map((v) => (
            <button key={v} role="radio" aria-checked={dir === v} type="button" onClick={() => setDir(v)} className={`h-9 rounded-lg text-[13.5px] font-semibold transition ${dir === v ? "bg-white text-[#0F1F1A] shadow-sm" : "text-[#5B6B65]"}`}>
              {v === "add" ? (isWallet ? "Credit (add)" : "Grant (+)") : isWallet ? "Debit (remove)" : "Deduct (−)"}
            </button>
          ))}
        </div>
        <FormField label={isWallet ? "Amount (₹)" : "Coins"} error={amountErr} hint={n >= 1 && !amountErr ? `New ${isWallet ? "balance" : "total"}: ${isWallet ? "₹" : ""}${after.toLocaleString("en-IN")}` : undefined}>
          {({ id, invalid }) => <Input id={id} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))} invalid={invalid} placeholder="0" data-autofocus />}
        </FormField>
        <FormField label="Reason" required hint="At least 5 characters. Kept in the audit log.">
          {({ id }) => <Textarea id={id} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder={isWallet ? "e.g. Refund for missed delivery" : "e.g. Goodwill for a late order"} />}
        </FormField>
      </div>
    </Modal>
  );
}

function AddressesTab({ d }: { d: UserDetail }) {
  if (!d.addresses.length) return <EmptyState title="No saved addresses" className="!py-10" />;
  return (
    <div className="space-y-3">
      {d.addresses.map((a) => (
        <div key={a.id} className="rounded-xl border border-[#E6ECE9] bg-white p-3.5 text-[13.5px]">
          <div className="mb-1 flex items-center gap-2">
            <span className="font-bold">{a.customLabel || humanize(a.label)}</span>
            {a.isDefault && <StatusBadge status="ACTIVE" label="Default" />}
          </div>
          <div className="text-[#3D4D47]">{[a.line1, a.line2, a.landmark && `Near ${a.landmark}`, a.locality, a.city, a.state, a.pincode].filter(Boolean).join(", ")}</div>
          {(a.receiverName || a.receiverPhone) && <div className="mt-1 text-[12.5px] text-[#6B7A74]">Receiver: {a.receiverName ?? "—"} {a.receiverPhone ? `· ${prettyPhone(a.receiverPhone)}` : ""}</div>}
        </div>
      ))}
    </div>
  );
}

function SubsTab({ d }: { d: UserDetail }) {
  if (!d.subscriptions.length) return <EmptyState title="No subscriptions" description="This customer has not subscribed to a meal plan." className="!py-10" />;
  return (
    <ul className="space-y-3">
      {d.subscriptions.map((s) => (
        <li key={s.id} className="rounded-xl border border-[#E6ECE9] bg-white p-3.5 text-[13.5px]">
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate font-bold">{s.planName ?? "Subscription"}</span>
            <StatusBadge status={s.status} />
          </div>
          <div className="mt-1 text-[12.5px] text-[#6B7A74]">
            {s.kitchen ? <KitchenLink id={s.kitchen.id}>{s.kitchen.name}</KitchenLink> : "—"} · {s.billingCycle ? humanize(s.billingCycle) : "—"} · {s.pricePerCycle != null ? <Money value={s.pricePerCycle} /> : "—"} · Started {s.startDate ? <DateTime value={s.startDate} /> : "—"}
          </div>
        </li>
      ))}
    </ul>
  );
}

function ReferralTab({ d }: { d: UserDetail }) {
  const r = d.referral;
  return (
    <div className="space-y-4">
      <Section title="Referral">
        <KeyValueGrid
          items={[
            { label: "Their code", value: r.code ? <code className="rounded bg-[#EEF2F0] px-2 py-0.5 text-[13px] font-semibold">{r.code}</code> : null },
            { label: "Friends referred", value: r.referredCount },
            { label: "Referred by", value: r.referredBy ? <Link className="font-semibold hover:text-[#0C6446] hover:underline" href={`/admin/users?open=${r.referredBy.id}`}>{r.referredBy.fullName || prettyPhone(r.referredBy.phone)}</Link> : "Joined without a referral", wide: true },
          ]}
        />
      </Section>
      <Section title="Recent referrals">
        {r.recentReferred.length === 0 ? (
          <p className="text-[13.5px] text-[#6B7A74]">Nobody has joined with this code yet.</p>
        ) : (
          <ul className="-my-2 divide-y divide-[#EEF2F0]">
            {r.recentReferred.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]">
                <Link href={`/admin/users?open=${u.id}`} className="min-w-0 truncate font-semibold hover:text-[#0C6446] hover:underline">{u.fullName || prettyPhone(u.phone)}</Link>
                <DateTime value={u.createdAt} relative className="shrink-0 text-[12px] text-[#8A9791]" />
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

function DevicesTab({ d }: { d: UserDetail }) {
  const s = d.device.activeSessions;
  return (
    <div className="space-y-4">
      <MiniStatGrid>
        <MiniStat label="Active sessions" value={s.length} />
        <MiniStat label="Push notifications" value={d.device.hasPushToken ? "Registered" : "Not set up"} tone={d.device.hasPushToken ? "good" : "default"} />
      </MiniStatGrid>
      <Section title="Active sessions (latest 5)">
        {s.length === 0 ? (
          <p className="text-[13.5px] text-[#6B7A74]">No active sessions. The customer is signed out everywhere.</p>
        ) : (
          <ul className="-my-2 divide-y divide-[#EEF2F0]">
            {s.map((x) => (
              <li key={x.id} className="flex items-start gap-3 py-2.5 text-[13.5px]">
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#8A9791]" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{x.deviceInfo || "Unknown device"}</div>
                  <div className="text-[12px] text-[#6B7A74]">{x.ipAddress ?? "IP unknown"} · signed in <DateTime value={x.createdAt} relative /></div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
