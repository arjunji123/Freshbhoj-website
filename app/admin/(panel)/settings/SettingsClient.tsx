"use client";

import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { PageHeader, Tabs } from "../../_ui";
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

/** Permission a tab needs to EDIT (everything here is readable with platform:read). Read-only roles get the same form, disabled. */
const WRITE_PERM: Record<string, AdminPerm> = { general: "config:write", availability: "platform:write", legal: "platform:write", faqs: "content:write", catalog: "catalog:write", areas: "ops:write", partners: "ops:write" };

/** Tabs whose write controls are individually permission-gated (hidden), so no blanket fieldset is needed. */
const PER_CONTROL = new Set(["faqs", "catalog", "areas", "partners"]);

function Guarded({ tab, children }: { tab: string; children: ReactNode }) {
  const { can } = useAdminAuth();
  const need = WRITE_PERM[tab];
  if (!need || can(need)) return <>{children}</>;
  return (
    <>
      <p className="mb-4 flex items-center gap-2 rounded-lg bg-[#F1F5F3] px-3 py-2 text-[13px] text-[#4A5A54]" role="status" data-testid="settings-readonly"><Lock className="h-4 w-4 shrink-0" />Read-only for your role. Ask the owner to make changes here.</p>
      {/* Form tabs: a disabled fieldset disables every input inside. List tabs hide each write control by permission instead. */}
      {PER_CONTROL.has(tab) ? children : <fieldset disabled className="m-0 min-w-0 border-0 p-0 [&_button:disabled]:opacity-60">{children}</fieldset>}
    </>
  );
}

export default function SettingsClient() {
  const url = useUrlState();
  const raw = url.get("tab");
  const tab = TABS.some((t) => t.id === raw) ? raw : "general";
  return (
    <>
      <PageHeader title="Settings" description="App configuration, app availability and maintenance, legal text, help content, the dish catalogue taxonomy, service areas, delivery partners and platform health." />
      <Tabs items={TABS} value={tab} onChange={(id) => url.set({ tab: id === "general" ? null : id }, { push: true })} className="mb-5" ariaLabel="Settings sections" />
      {tab === "general" && <Guarded tab="general"><GeneralTab /></Guarded>}
      {tab === "availability" && <Guarded tab="availability"><AvailabilityTab /></Guarded>}
      {tab === "legal" && <Guarded tab="legal"><LegalTab /></Guarded>}
      {tab === "faqs" && <Guarded tab="faqs"><FaqsTab /></Guarded>}
      {tab === "catalog" && <Guarded tab="catalog"><CatalogTab /></Guarded>}
      {tab === "areas" && <Guarded tab="areas"><AreasTab /></Guarded>}
      {tab === "partners" && <Guarded tab="partners"><PartnersTab /></Guarded>}
      {tab === "system" && <SystemTab />}
    </>
  );
}
