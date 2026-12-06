"use client";

import { History, PenSquare } from "lucide-react";
import { useUrlState } from "../../../../lib/admin/useUrlState";
import { useAdminAuth } from "../../../../lib/admin/AdminAuthProvider";
import { PageHeader, Tabs } from "../../_ui";
import ComposeTab from "./ComposeTab";
import HistoryTab from "./HistoryTab";

export default function BroadcastsClient() {
  const url = useUrlState();
  const { can } = useAdminAuth();
  // Composing needs content:write; read-only roles only get the history.
  const canCompose = can("content:write");
  const tab = url.get("tab") === "history" || !canCompose ? "history" : "compose";
  return (
    <>
      <PageHeader
        title="Broadcasts"
        description="Send an announcement to customers and kitchen partners. It lands in their in-app notification list and, for people with push enabled, as a phone notification."
      />
      <Tabs
        ariaLabel="Broadcast sections"
        className="mb-5"
        value={tab}
        onChange={(id) => url.set({ tab: id === "history" ? "history" : null }, { push: true })}
        items={[
          ...(canCompose ? [{ id: "compose", label: "Compose", icon: <PenSquare className="h-4 w-4" /> }] : []),
          { id: "history", label: "History", icon: <History className="h-4 w-4" /> },
        ]}
      />
      {tab === "history" ? <HistoryTab onCompose={() => url.set({ tab: null }, { push: true })} /> : <ComposeTab />}
    </>
  );
}
