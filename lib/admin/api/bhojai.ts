// Typed wrappers for /admin/bhojai (read-only; phone numbers arrive masked).
import { adminGet, type Paged, type QueryParams } from "../adminApi";

export interface ConversationRow {
  id: string;
  status: "ACTIVE" | "ARCHIVED";
  createdAt: string;
  updatedAt: string;
  kitchen: { accountId: string; kitchenId: string | null; name: string | null; ownerName: string | null; phone: string };
  messageCount: number;
  userMessageCount: number;
  toolsUsed: string[];
  toolErrors: number;
  escalated: boolean;
  openEscalation: boolean;
  lastQuestion: string | null;
}

export interface ConversationMessage {
  id: string;
  role: "USER" | "MODEL" | "FUNCTION";
  kind: "user" | "assistant" | "tool_call" | "tool_result";
  createdAt: string;
  text: string | null;
  toolCalls: Array<{ name: string; args: unknown }>;
  toolResults: Array<{ name: string; ok: boolean; response: unknown }>;
  card: unknown;
}

export interface ConversationDetail {
  id: string;
  status: "ACTIVE" | "ARCHIVED";
  createdAt: string;
  updatedAt: string;
  kitchen: ConversationRow["kitchen"];
  escalations: Array<{ id: string; reason: string; status: string; createdAt: string; resolvedAt: string | null; assignedTo: string | null }>;
  messageCount: number;
  truncated: boolean;
  messages: ConversationMessage[];
}

export interface BhojAiStats {
  range: { from: string; to: string };
  totals: {
    conversations: number;
    activeKitchens: number;
    messages: number;
    userMessages: number;
    avgUserMessagesPerConversation: number;
    toolCalls: number;
    toolErrors: number;
    errorRate: number;
    escalations: number;
    escalationRate: number;
  };
  daily: Array<{ date: string; conversations: number; messages: number; userMessages: number }>;
  topIntents: Array<{ tool: string; calls: number; errors: number }>;
  tokensTracked: boolean;
}

export const bhojaiApi = {
  list: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<ConversationRow>>("/admin/bhojai/conversations", q, { signal }),
  detail: (id: string, signal?: AbortSignal) => adminGet<ConversationDetail>(`/admin/bhojai/conversations/${id}`, undefined, { signal }),
  stats: (q: QueryParams, signal?: AbortSignal) => adminGet<BhojAiStats>("/admin/bhojai/stats", q, { signal }),
};
