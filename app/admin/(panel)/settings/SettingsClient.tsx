"use client";

import { Lock } from "lucide-react";
import { Card, ErrorState, PageHeader, Skeleton, Tabs } from "../../_ui";
import { NoAccess } from "../../_ui/AdminShell";
import { configApi, type ConfigResponse } from "../../../../lib/admin/api/settings";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useAdminAuth } from "../../../../lib/admin/AdminAuthProvider";
import type { AdminPerm } from "../../../../lib/admin/permissions";
import { useUrlState } from "../../../../lib/admin/useUrlState";
import AvailabilityTab from "./AvailabilityTab";
import CatalogTab from "./CatalogTab";
import FaqsTab from "./FaqsTab";
import GeneralTab from "./GeneralTab";
import LegalTab from "./LegalTab";
import { AreasTab, PartnersTab } from "./OpsTabs";
import SystemTab from "./SystemTab";

const TABS = [
  { id: "general", label: "General" },
  { id: "availability", label: "App availability" },
  { id: "legal", label: "Legal text" },
  { id: "faqs", label: "FAQs" },
  { id: "catalog", label: "Categories & cuisines" },
  { id: "areas", label: "Service areas" },
  { id: "partners", label: "Delivery partners" },
  { id: "system", label: "System health" },
];

/** Permission a tab needs to EDIT. Tabs the role cannot write are hidden; "system" is informational and always listed. */
const WRITE_PERM: Record<string, AdminPerm> = { general: "config:write", availability: "platform:write", legal: "platform:write", faqs: "content:write", catalog: "catalog:write", areas: "ops:write", partners: "ops:write" };

/** Clean read-only summary (plain text, no disabled inputs) of the app configuration, for roles that can read but not edit anything here. */
function ReadOnlySummary() {
  const q = useAdminQuery<ConfigResponse>("config", (s) => configApi.get(s));
  if (q.isLoading) return <Card title="Current configuration"><Skeleton className="h-24 w-full" /></Card>;
  if (!q.data) return <Card title="Current configuration"><ErrorState message={q.error?.message} onRetry={() => void q.refetch()} /></Card>;
  return (
    <Card title="Current configuration">
      <p className="mb-4 flex items-center gap-2 text-[13px] text-[#4A5A54]" role="status" data-testid="settings-readonly"><Lock className="h-4 w-4 shrink-0" />Read-only for your role. Ask the owner to make changes here.</p>
      <dl className="grid gap-x-8 gap-y-3 md:grid-cols-2" data-testid="settings-summary">
        {q.data.fields.map((f) => (
          <div key={f.key} className="flex items-baseline justify-between gap-3 border-b border-[#EEF2F0] pb-2">
            <dt className="text-[13px] text-[#5B6B65]">{f.label}</dt>
            <dd className="text-[13.5px] font-semibold text-[#0F1F1A]">{f.value === null || f.value === "" ? "Not set" : String(f.value)}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export default function SettingsClient() {
  const url = useUrlState();
  const { can, me } = useAdminAuth();
  const raw = url.get("tab");
  // Wait for /me so the tab bar does not flash tabs the role cannot use.
  const allowed = TABS.filter((t) => t.id === "system" || (WRITE_PERM[t.id] && can(WRITE_PERM[t.id])));
  const header = <PageHeader title="Settings" description="App configuration, app availability and maintenance, legal text, help content, the dish catalogue taxonomy, service areas, delivery partners and platform health." />;
  if (!me) return header;
  if (allowed.length === 0) return <NoAccess what="Settings" role={me.role} />;
  // A hidden / unknown tab in the URL falls back to the first allowed one.
  const tab = allowed.find((t) => t.id === raw)?.id ?? allowed[0].id;
  const writable = allowed.some((t) => t.id !== "system");
  return (
    <>
      {header}
      {allowed.length > 1 && <Tabs items={allowed} value={tab} onChange={(id) => url.set({ tab: id === allowed[0].id ? null : id }, { push: true })} className="mb-5" ariaLabel="Settings sections" />}
      {!writable && <div className="mb-5"><ReadOnlySummary /></div>}
      {tab === "general" && <GeneralTab />}
      {tab === "availability" && <AvailabilityTab />}
      {tab === "legal" && <LegalTab />}
      {tab === "faqs" && <FaqsTab />}
      {tab === "catalog" && <CatalogTab />}
      {tab === "areas" && <AreasTab />}
      {tab === "partners" && <PartnersTab />}
      {tab === "system" && <SystemTab />}
    </>
  );
}
