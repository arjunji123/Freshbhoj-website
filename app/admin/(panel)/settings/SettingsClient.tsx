"use client";

import { PageHeader, Tabs } from "../../_ui";
import { useUrlState } from "../../../../lib/admin/useUrlState";
import CatalogTab from "./CatalogTab";
import FaqsTab from "./FaqsTab";
import GeneralTab from "./GeneralTab";
import { AreasTab, PartnersTab } from "./OpsTabs";
import SystemTab from "./SystemTab";

const TABS = [
  { id: "general", label: "General" },
  { id: "faqs", label: "FAQs" },
  { id: "catalog", label: "Categories & cuisines" },
  { id: "areas", label: "Service areas" },
  { id: "partners", label: "Delivery partners" },
  { id: "system", label: "System health" },
];

export default function SettingsClient() {
  const url = useUrlState();
  const raw = url.get("tab");
  const tab = TABS.some((t) => t.id === raw) ? raw : "general";
  return (
    <>
      <PageHeader title="Settings" description="App configuration, help content, the dish catalogue taxonomy, service areas, delivery partners and platform health." />
      <Tabs items={TABS} value={tab} onChange={(id) => url.set({ tab: id === "general" ? null : id }, { push: true })} className="mb-5" ariaLabel="Settings sections" />
      {tab === "general" && <GeneralTab />}
      {tab === "faqs" && <FaqsTab />}
      {tab === "catalog" && <CatalogTab />}
      {tab === "areas" && <AreasTab />}
      {tab === "partners" && <PartnersTab />}
      {tab === "system" && <SystemTab />}
    </>
  );
}
