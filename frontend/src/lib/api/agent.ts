import { apiRequest } from "./client";

export type AgentLanguage = "te" | "hi" | "en";

export interface AgentSettings {
  language: AgentLanguage;
  share_quantity: boolean;
  voice: string;
  daily_limit: number;
  provider: "auto" | "gemini" | "sarvam";
}
export interface AgentStatus {
  voice_ready: boolean;
  gemini_key: boolean;
  sarvam_key: boolean;
  used_today: number;
  limit_today: number;
  pending_requests: number;
  settings: AgentSettings;
}
export interface AgentReply {
  heard?: string;
  reply: string;
  source?: string | null;
  language: AgentLanguage;
  needs_person: boolean;
  audio_base64: string | null;
  audio_mime: string | null;
  voice_problem: string | null;
}
export interface Conversation {
  id: string;
  channel: "browser" | "public";
  language: AgentLanguage;
  needs_person: boolean;
  summary: string;
  created_at: string;
}
export interface ConversationMessage {
  seq: number;
  role: "caller" | "agent";
  text: string;
  source: string | null;
}
export interface OrderRequest {
  id: string;
  number: string;
  product_name: string;
  unit: string;
  qty: string;
  quoted_price: string;
  current_price: string;
  caller_name: string;
  caller_phone: string;
  status: "pending" | "approved" | "rejected";
  sale_number: string | null;
  created_at: string;
}
export interface ShopNote {
  id: string;
  title: string;
  content: string;
}

export function agentApi(tenantCode: string) {
  const base = `/tenants/${encodeURIComponent(tenantCode)}/agent`;
  const call = async <T>(method: string, path: string, body?: unknown): Promise<T> =>
    (await apiRequest<{ data: T }>(`${base}${path}`, { method, body })).data;
  return {
    status: () => call<AgentStatus>("GET", "/status"),
    saveSettings: (body: AgentSettings) => call<unknown>("PUT", "/settings", body),
    start: (language: AgentLanguage) => call<{ id: string; reply: string }>("POST", "/conversations", { language }),
    text: (id: string, text: string, speak: boolean) =>
      call<AgentReply>("POST", `/conversations/${id}/text`, { text, speak }),
    voice: (id: string, audio: string, mime: string) =>
      call<AgentReply>("POST", `/conversations/${id}/voice`, { audio_base64: audio, mime }),
    conversations: () => call<{ conversations: Conversation[] }>("GET", "/conversations"),
    messages: (id: string) => call<{ messages: ConversationMessage[] }>("GET", `/conversations/${id}`),
    handled: (id: string) => call<unknown>("POST", `/conversations/${id}/handled`),
    requests: () => call<{ requests: OrderRequest[] }>("GET", "/order-requests"),
    approve: (id: string) => call<{ sale: { number: string } }>("POST", `/order-requests/${id}/approve`),
    reject: (id: string) => call<unknown>("POST", `/order-requests/${id}/reject`),
    notes: () => call<{ notes: ShopNote[] }>("GET", "/notes"),
    saveNote: (body: { title: string; content: string }, id?: string) =>
      call<unknown>(id ? "PUT" : "POST", id ? `/notes/${id}` : "/notes", body),
    deleteNote: (id: string) => call<unknown>("DELETE", `/notes/${id}`),
  };
}
