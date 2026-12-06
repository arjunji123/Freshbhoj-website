"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { ledgerApi, reasonLabel, type UserCoinTx, type UserWalletTx } from "../../../../lib/admin/api/ledger";
import { Button, DateTime, EmptyState, ErrorState, Money, Select, Skeleton } from "../../_ui";
import { Section } from "../../_ui/detail";

const PAGE = 10;
type Kind = "wallet" | "coins";
const WALLET_REASONS = ["TOPUP", "ORDER_PAYMENT", "SUBSCRIPTION_PAYMENT", "WITHDRAWAL", "REFUND", "ADMIN_ADJUSTMENT"];
const COIN_REASONS = ["REFERRAL_REFERRER_BONUS", "REFERRAL_REFEREE_BONUS", "ORDER_REDEMPTION", "SUBSCRIPTION_REDEMPTION", "ORDER_REFUND", "ADMIN_ADJUSTMENT"];

/** Paged ledger for the user drawer: replaces the old "latest 10". Same row layout for wallet and coins. */
export function UserLedger({ userId, kind }: { userId: string; kind: Kind }) {
  const [page, setPage] = useState(1);
  const [type, setType] = useState("");
  const [reason, setReason] = useState("");
  const query = { page, limit: PAGE, type: type || undefined, reason: reason || undefined };
  // Key starts with "users" so adjusting the wallet/coins (which invalidates "users") refreshes this list.
  const q = useAdminQuery<{ items: Array<UserWalletTx | UserCoinTx>; meta: { total: number; totalPages: number; page: number; hasNextPage: boolean } }>(
    `users/ledger/${kind}/${userId}?${JSON.stringify(query)}`,
    (signal) => (kind === "wallet" ? ledgerApi.userWallet(userId, query, signal) : ledgerApi.userCoins(userId, query, signal)),
  );
  const items = q.data?.items;
  const meta = q.data?.meta;
  const title = kind === "wallet" ? "Wallet ledger" : "Coin history";
  const filterChanged = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => { set(e.target.value); setPage(1); };
  return (
    <Section title={`${title}${meta ? ` (${meta.total})` : ""}`}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="w-[150px]"><Select aria-label={`${title}: type`} value={type} onChange={filterChanged(setType)} placeholder="Credit and debit" options={[{ value: "CREDIT", label: "Credits" }, { value: "DEBIT", label: "Debits" }]} /></div>
        <div className="w-[190px]"><Select aria-label={`${title}: reason`} value={reason} onChange={filterChanged(setReason)} placeholder="All reasons" options={(kind === "wallet" ? WALLET_REASONS : COIN_REASONS).map((r) => ({ value: r, label: reasonLabel(r) }))} /></div>
        <Link href={`/admin/ledger?userId=${userId}&source=${kind === "wallet" ? "CUSTOMER_WALLET" : "COINS"}`} className="ml-auto inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#12865F] hover:underline">Open in Ledger <ExternalLink className="h-3.5 w-3.5" /></Link>
      </div>
      {q.error && !items ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : !items ? (
        <div className="space-y-2"><Skeleton className="h-12" /><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
      ) : items.length === 0 ? (
        <EmptyState title={type || reason ? "Nothing matches" : kind === "wallet" ? "No wallet activity" : "No coin activity"} className="!py-8" />
      ) : (
        <ul className="-my-2 divide-y divide-[#EEF2F0]" aria-label={title}>
          {items.map((t) => {
            const credit = kind === "wallet" ? (t as UserWalletTx).type === "CREDIT" : (t as UserCoinTx).amount >= 0;
            const amt = kind === "wallet" ? (t as UserWalletTx).amountRs : Math.abs((t as UserCoinTx).amount);
            const desc = kind === "wallet" ? (t as UserWalletTx).description : null;
            return (
              <li key={t.id} className="flex items-start gap-3 py-2.5 text-[13.5px]">
                <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${credit ? "bg-[#E6F6EF] text-[#0C6446]" : "bg-[#FDECEC] text-[#B42323]"}`}>{credit ? <ArrowDownLeft className="h-4 w-4" aria-label="Credit" /> : <ArrowUpRight className="h-4 w-4" aria-label="Debit" />}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{reasonLabel(t.reason)}{desc && desc !== reasonLabel(t.reason) && t.reason !== "ADMIN_ADJUSTMENT" ? <span className="font-normal text-[#5B6B65]"> · {desc}</span> : null}</div>
                  {t.note && <div className="break-words text-[12.5px] italic text-[#6B7A74]">Admin note: {t.note}</div>}
                  <DateTime value={t.createdAt} seconds className="text-[12px] text-[#8A9791]" />
                </div>
                <span className={`shrink-0 font-semibold tabular-nums ${credit ? "text-[#0C6446]" : "text-[#B42323]"}`}>
                  {credit ? "+" : "−"}
                  {kind === "wallet" ? <Money value={amt} /> : amt.toLocaleString("en-IN")}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {meta && meta.totalPages > 1 && (
        <nav className="mt-3 flex items-center justify-between gap-2 text-[12.5px] text-[#5B6B65]" aria-label={`${title} pages`}>
          <span>Page {meta.page} of {meta.totalPages}</span>
          <span className="flex gap-1.5">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} leftIcon={<ChevronLeft className="h-4 w-4" />}>Newer</Button>
            <Button size="sm" variant="secondary" disabled={!meta.hasNextPage} onClick={() => setPage((p) => p + 1)} rightIcon={<ChevronRight className="h-4 w-4" />}>Older</Button>
          </span>
        </nav>
      )}
    </Section>
  );
}
