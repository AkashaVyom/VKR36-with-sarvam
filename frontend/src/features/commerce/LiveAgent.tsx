"use client";

import React, { useCallback, useMemo, useState } from "react";
import { DataTable, type ColumnDef } from "@/components/tables/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import {
  agentApi,
  type AgentLanguage,
  type AgentStatus,
  type Conversation,
  type OrderRequest,
  type ShopNote,
} from "@/lib/api/agent";
import { cn, formatInr } from "@/lib/utilities/cn";
import { AgentTalk, LANGUAGE_NAMES } from "./AgentTalk";
import { PublicPageSettings } from "./PublicPageSettings";
import {
  BORDER,
  PANEL,
  Field,
  LiveShell,
  Loaded,
  MUTED,
  Notice,
  PageHead,
  errorText,
  qty,
  useBusiness,
  useLoad,
} from "./shared";

export type AgentTab = "public" | "talk" | "requests" | "conversations" | "shop" | "settings";
const TABS: { id: AgentTab; label: string }[] = [
  { id: "talk", label: "Talk to the agent" },
  { id: "requests", label: "Order requests" },
  { id: "conversations", label: "Conversations" },
  { id: "shop", label: "Shop information" },
  { id: "public", label: "Customer page" },
  { id: "settings", label: "Settings" },
];
const when = (value: string) => new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

function useAgentApi() {
  const { code } = useBusiness();
  return useMemo(() => agentApi(code), [code]);
}

function Requests({ onChanged }: { onChanged: () => void }) {
  const api = useAgentApi();
  const { can } = useBusiness();
  const list = useLoad(useCallback(() => api.requests(), [api]));
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function decide(request: OrderRequest, approve: boolean) {
    setBusy(true);
    try {
      if (approve) {
        const { sale } = await api.approve(request.id);
        setMessage({ tone: "success", text: `${request.number} is now sale ${sale.number}. Stock is updated.` });
      } else {
        await api.reject(request.id);
        setMessage({ tone: "success", text: `${request.number} was rejected. Stock did not change.` });
      }
      list.reload();
      onChanged();
    } catch (e) {
      setMessage({ tone: "error", text: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  const columns: ColumnDef<OrderRequest>[] = [
    { key: "number", header: "Request", render: (r) => <span title={when(r.created_at)}>{r.number}</span> },
    {
      key: "caller_name",
      header: "Customer",
      render: (r) => (
        <>
          {r.caller_name}
          <br />
          <a className={`text-xs underline ${MUTED}`} href={`tel:+91${r.caller_phone}`}>
            {r.caller_phone}
          </a>
        </>
      ),
    },
    { key: "product_name", header: "Product", render: (r) => `${r.product_name}, ${qty(r.qty)} ${r.unit}` },
    {
      key: "quoted_price",
      header: "Price told",
      align: "right",
      render: (r) => (
        <>
          {formatInr(Number(r.quoted_price))}
          {r.status === "pending" && Number(r.quoted_price) !== Number(r.current_price) && (
            <span className="block text-xs text-warning">Now {formatInr(Number(r.current_price))}</span>
          )}
        </>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      render: (r) =>
        r.status === "approved" ? (
          <Badge tone="success">Sale {r.sale_number}</Badge>
        ) : r.status === "rejected" ? (
          <Badge tone="error">Rejected</Badge>
        ) : can("orders.approve") ? (
          <span className="inline-flex gap-2">
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void decide(r, false)}>
              Reject
            </Button>
            <Button size="sm" variant="accent" disabled={busy} onClick={() => void decide(r, true)}>
              Approve sale
            </Button>
          </span>
        ) : (
          <Badge tone="warning">Waiting</Badge>
        ),
    },
  ];
  return (
    <>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <Loaded state={list}>
        <DataTable
          data={list.data?.requests ?? []}
          columns={columns}
          pageSize={15}
          emptyTitle="No order requests yet"
          emptyDescription="Requests taken by the agent appear here. Stock changes only when you approve one."
        />
      </Loaded>
    </>
  );
}

function Transcript({ conversation, onClose }: { conversation: Conversation; onClose: () => void }) {
  const api = useAgentApi();
  const state = useLoad(useCallback(() => api.messages(conversation.id), [api, conversation.id]));
  return (
    <Dialog
      open
      onClose={onClose}
      title={when(conversation.created_at)}
      className="max-h-[85vh] max-w-2xl overflow-y-auto"
    >
      <Loaded state={state}>
        <ul className="space-y-3 text-sm">
          {state.data?.messages.map((m) => (
            <li key={m.seq}>
              <strong>{m.role === "caller" ? "Customer" : "Agent"}:</strong> {m.text}
              {m.source && <span className={`block text-xs ${MUTED}`}>From {m.source}</span>}
            </li>
          ))}
        </ul>
      </Loaded>
    </Dialog>
  );
}

function Conversations() {
  const api = useAgentApi();
  const list = useLoad(useCallback(() => api.conversations(), [api]));
  const [open, setOpen] = useState<Conversation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const columns: ColumnDef<Conversation>[] = [
    { key: "created_at", header: "When", render: (c) => when(c.created_at) },
    {
      key: "language",
      header: "Language",
      render: (c) => `${LANGUAGE_NAMES[c.language]}${c.channel === "public" ? ", customer page" : ""}`,
    },
    { key: "summary", header: "Summary", render: (c) => c.summary || "No product or request" },
    {
      key: "needs_person",
      header: "",
      align: "right",
      render: (c) => (
        <span className="inline-flex items-center gap-2">
          {c.needs_person && (
            <>
              <Badge tone="error">Needs staff</Badge>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  api
                    .handled(c.id)
                    .then(list.reload)
                    .catch((e: unknown) => setError(errorText(e)))
                }
              >
                Mark done
              </Button>
            </>
          )}
          <Button size="sm" variant="outline" onClick={() => setOpen(c)}>
            Read
          </Button>
        </span>
      ),
    },
  ];
  return (
    <>
      {error && <Notice tone="error">{error}</Notice>}
      <Loaded state={list}>
        <DataTable
          data={list.data?.conversations ?? []}
          columns={columns}
          pageSize={15}
          emptyTitle="No conversations yet"
          emptyDescription="Start one in Talk to the agent."
        />
      </Loaded>
      {open && <Transcript conversation={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function NoteForm({ note, onClose, onSaved }: { note?: ShopNote; onClose: () => void; onSaved: () => void }) {
  const api = useAgentApi();
  const [title, setTitle] = useState(note?.title ?? "");
  const [content, setContent] = useState(note?.content ?? "");
  const [error, setError] = useState<string | null>(null);
  const finish = (task: Promise<unknown>) => task.then(onSaved).catch((e: unknown) => setError(errorText(e)));
  return (
    <Dialog open onClose={onClose} title={note ? "Edit information" : "Add information"}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void finish(api.saveNote({ title, content }, note?.id));
        }}
      >
        <Field label="Topic">
          <Input
            required
            maxLength={200}
            value={title}
            placeholder="Shop timings"
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>
        <Field label="What the agent may tell customers">
          <textarea
            required
            rows={8}
            maxLength={20000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Open 9 am to 8 pm, Monday to Saturday."
            className={`w-full rounded-md border bg-transparent p-3 text-sm ${BORDER}`}
          />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex justify-end gap-2">
          {note && (
            <Button
              type="button"
              variant="ghost"
              className="mr-auto"
              onClick={() => void finish(api.deleteNote(note.id))}
            >
              Delete
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save</Button>
        </div>
      </form>
    </Dialog>
  );
}

function ShopInformation() {
  const api = useAgentApi();
  const { can } = useBusiness();
  const list = useLoad(useCallback(() => api.notes(), [api]));
  const [editing, setEditing] = useState<{ note?: ShopNote } | null>(null);
  const manage = can("ai.settings.manage");
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={`max-w-xl text-sm ${MUTED}`}>
          Timings, delivery, payment and return rules. Don&apos;t put stock or prices here: the agent reads those live.
          Everything here can be told to customers.
        </p>
        {manage && (
          <Button size="sm" variant="accent" onClick={() => setEditing({})}>
            Add information
          </Button>
        )}
      </div>
      <Loaded state={list}>
        {!list.data?.notes.length && <p className="text-sm">Nothing added yet.</p>}
        <ul className="grid gap-3 md:grid-cols-2">
          {list.data?.notes.map((n) => (
            <li key={n.id} className={`rounded-lg border p-4 ${BORDER} ${PANEL}`}>
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold">{n.title}</h2>
                {manage && (
                  <Button size="sm" variant="ghost" onClick={() => setEditing({ note: n })}>
                    Edit
                  </Button>
                )}
              </div>
              <p className="mt-1 line-clamp-6 whitespace-pre-line text-sm">{n.content}</p>
            </li>
          ))}
        </ul>
      </Loaded>
      {editing && (
        <NoteForm
          note={editing.note}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            list.reload();
          }}
        />
      )}
    </>
  );
}

function SettingsForm({ status, onChanged }: { status: AgentStatus; onChanged: () => void }) {
  const api = useAgentApi();
  const { can } = useBusiness();
  const [form, setForm] = useState(status.settings);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const manage = can("ai.settings.manage");
  return (
    <form
      className="max-w-md space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        api
          .saveSettings(form)
          .then(() => {
            setMessage({ tone: "success", text: "Settings saved." });
            onChanged();
          })
          .catch((err: unknown) => setMessage({ tone: "error", text: errorText(err) }));
      }}
    >
      <Field label="First language">
        <Select
          value={form.language}
          disabled={!manage}
          onChange={(e) => setForm({ ...form, language: e.target.value as AgentLanguage })}
        >
          {Object.entries(LANGUAGE_NAMES).map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="AI service">
        <Select
          value={form.provider}
          disabled={!manage}
          onChange={(e) => setForm({ ...form, provider: e.target.value as AgentStatus["settings"]["provider"] })}
        >
          <option value="auto">Automatic: Gemini first, then Sarvam</option>
          <option value="gemini">Gemini only{status.gemini_key ? "" : " (no key yet)"}</option>
          <option value="sarvam">Sarvam only{status.sarvam_key ? "" : " (no key yet)"}</option>
        </Select>
      </Field>
      <Field label="Sarvam voice">
        <Select value={form.voice} disabled={!manage} onChange={(e) => setForm({ ...form, voice: e.target.value })}>
          {["priya", "neha", "kavya", "ritu", "shubh", "rahul", "aditya", "vijay"].map((v) => (
            <option key={v} value={v}>
              {v.charAt(0).toUpperCase() + v.slice(1)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Most AI requests per day">
        <Input
          type="number"
          min={0}
          max={10000}
          required
          disabled={!manage}
          value={form.daily_limit}
          onChange={(e) => setForm({ ...form, daily_limit: Number(e.target.value) })}
        />
      </Field>
      <p className={`text-xs ${MUTED}`}>
        A spoken question uses 2 to 4 requests. Used today: {status.used_today} of {status.limit_today}.
      </p>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          disabled={!manage}
          checked={form.share_quantity}
          onChange={(e) => setForm({ ...form, share_quantity: e.target.checked })}
        />
        Tell customers the exact quantity in stock. When off, the agent says only whether it is available.
      </label>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      {manage && <Button type="submit">Save settings</Button>}
    </form>
  );
}

function Agent({ initialTab }: { initialTab: AgentTab }) {
  const api = useAgentApi();
  const [tab, setTab] = useState(initialTab);
  const status = useLoad(useCallback(() => api.status(), [api]));
  const s = status.data;
  return (
    <>
      <PageHead title="AI agent" hint="Answers customers from your live stock and prices.">
        {s && (
          <Badge tone={s.voice_ready ? "success" : "warning"}>
            {s.voice_ready
              ? `${[s.gemini_key && "Gemini", s.sarvam_key && "Sarvam"].filter(Boolean).join(" + ")} is on`
              : "Voice off"}
          </Badge>
        )}
      </PageHead>
      <nav className="flex flex-wrap gap-2" aria-label="AI agent sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={tab === t.id ? "page" : undefined}
            onClick={() => setTab(t.id)}
            className={cn("pill", tab === t.id && "pill-on")}
          >
            {t.label}
            {t.id === "requests" && s && s.pending_requests > 0 && ` (${s.pending_requests})`}
          </button>
        ))}
      </nav>
      <Loaded state={status}>
        {s && (
          <>
            {tab === "talk" && (
              <>
                {!s.voice_ready && (
                  <Notice tone="info">
                    Voice is off, because no AI key is added yet. Typing already works for product, price and order
                    questions. To turn voice on, add GEMINI_API_KEY or SARVAM_API_KEY to the server settings.
                  </Notice>
                )}
                <AgentTalk
                  api={api}
                  voiceReady={s.voice_ready}
                  firstLanguage={s.settings.language}
                  onChanged={status.reload}
                />
                <p className={`text-xs ${MUTED}`}>
                  This is a browser test. Real phone calls need a phone number from a calling company and are not
                  connected yet.
                </p>
              </>
            )}
            {tab === "requests" && <Requests onChanged={status.reload} />}
            {tab === "conversations" && <Conversations />}
            {tab === "shop" && <ShopInformation />}
            {tab === "public" && <PublicPageSettings />}
            {tab === "settings" && <SettingsForm status={s} onChanged={status.reload} />}
          </>
        )}
      </Loaded>
    </>
  );
}

export function LiveAgent({ workspaceId, tab = "talk" }: { workspaceId: string; tab?: AgentTab }) {
  return (
    <LiveShell workspaceId={workspaceId}>
      <Agent initialTab={tab} />
    </LiveShell>
  );
}
