"use client";

import { useMemo, useState } from "react";
import { LogOut, ShieldCheck } from "lucide-react";
import { adminAuthApi } from "../../../../lib/admin/adminApi";
import { useAdminAuth } from "../../../../lib/admin/AdminAuthProvider";
import { useToast } from "../../_ui";
import { ROLE_INFO } from "../../../../lib/admin/api/staff";
import { Button, Card, ConfirmDialog, KeyValueGrid, PageHeader, Skeleton, DateTime } from "../../_ui";

const AREAS: Array<[string, string]> = [
  ["dashboard", "Overview"], ["users", "Customers"], ["kitchens", "Kitchens"], ["orders", "Orders"], ["subscriptions", "Subscriptions"], ["payments", "Payments and payouts"], ["reports", "Reports"], ["ledger", "Ledger"],
  ["catalog", "Meals and catalog"], ["content", "Coupons, banners, ads, notifications"], ["moderation", "Reviews, reels and stories"], ["support", "Support and FSSAI"], ["bhojai", "BhojAI conversations"],
  ["ops", "Service areas and delivery partners"], ["audit", "Audit log"], ["security", "OTP and sessions"], ["platform", "App availability and legal"], ["config", "Commission and pricing"], ["staff", "Staff"],
];
const LEVEL = (perms: string[], r: string) => {
  const has = (a: string) => perms.includes(`${r}:${a}`);
  if (has("delete") && has("write")) return "Full";
  if (has("write") || has("money")) return "Edit";
  if (has("hide")) return "Hide only";
  if (has("read")) return "View";
  return "No access";
};

export default function AccountClient() {
  const { me, logout } = useAdminAuth();
  const toast = useToast();
  const [all, setAll] = useState(false);
  const perms = useMemo(() => me?.permissions ?? [], [me]);
  if (!me) return <Skeleton className="h-64 w-full" />;
  const info = ROLE_INFO[me.role];
  return (
    <>
      <PageHeader title="My account" description="Who you are signed in as and what this role can do. The server enforces it on every request." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card title="Profile">
          <div className="mb-4 flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-[#0C4A38] text-white"><ShieldCheck className="h-6 w-6" /></span>
            <div className="min-w-0">
              <div className="truncate text-[17px] font-bold text-[#0F1F1A]" data-testid="account-name">{me.name}</div>
              <span className="mt-0.5 inline-flex rounded-full bg-[#E6F6EF] px-2 py-0.5 text-[12px] font-bold text-[#0C6446]" data-testid="account-role">{info.label}</span>
            </div>
          </div>
          <KeyValueGrid columns={1} items={[
            { label: "What this role is for", value: info.summary },
            { label: "Session ends", value: <DateTime value={me.expiresAt} /> },
            ...(me.account ? [{ label: "Last sign-in", value: me.account.lastLoginAt ? <DateTime value={me.account.lastLoginAt} relative /> : null }, { label: "Note", value: me.account.note }] : [{ label: "Sign-in", value: "Server access code (owner)" }]),
          ]} />
          <div className="mt-5 flex flex-wrap gap-2">
            <Button variant="secondary" leftIcon={<LogOut className="h-4 w-4" />} onClick={() => void logout()}>Log out</Button>
            <Button variant="danger" onClick={() => setAll(true)}>Sign out everywhere</Button>
          </div>
          <p className="mt-3 text-[12.5px] text-[#6B7A74]">Sessions last 12 hours. &quot;Sign out everywhere&quot; ends every browser you are signed in on, including this one.{me.isOwner ? " The access code itself is set on the server." : ""}</p>
        </Card>
        <Card title="What you can do">
          <ul className="divide-y divide-[#EEF2F0]" aria-label="Permissions by area">
            {AREAS.map(([r, label]) => {
              const lv = LEVEL(perms, r);
              return (
                <li key={r} className="flex items-center justify-between gap-3 py-2 text-[13.5px]">
                  <span className="text-[#0F1F1A]">{label}</span>
                  <span className={lv === "No access" ? "text-[#8A9791]" : lv === "View" ? "font-semibold text-[#4A5A54]" : "font-semibold text-[#0C6446]"}>{lv}</span>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
      <ConfirmDialog open={all} onClose={() => setAll(false)} tone="danger" title="Sign out everywhere?" confirmLabel="Sign out everywhere" description="Every browser where you are signed in is signed out, including this one. You can sign in again with your access code."
        onConfirm={async () => { await adminAuthApi.logoutAll(); toast.success("Signed out everywhere"); await logout(); }} />
    </>
  );
}
