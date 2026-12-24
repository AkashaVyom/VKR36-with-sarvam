"use client";

import React, { useEffect, useRef, useState } from "react";
import { Mic, Send, Square } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { AgentLanguage, AgentReply } from "@/lib/api/agent";
import { cn } from "@/lib/utilities/cn";
import { BORDER, PANEL, Field, MUTED, Notice, errorText } from "./shared";

const MAX_SECONDS = 28; // the speech services accept about 30 seconds
export const LANGUAGE_NAMES: Record<AgentLanguage, string> = { te: "తెలుగు", hi: "हिन्दी", en: "English" };

interface Line {
  role: "caller" | "agent";
  text: string;
  source?: string | null;
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("The recording could not be read."));
    reader.readAsDataURL(blob);
  });
}

export interface TalkApi {
  start: (language: AgentLanguage) => Promise<{ id: string; reply: string }>;
  text: (id: string, text: string, speak: boolean) => Promise<AgentReply>;
  voice: (id: string, audio: string, mime: string) => Promise<AgentReply>;
}

export interface TalkWords {
  intro: string;
  start: string;
  speak: string;
  stop: string;
  type: string;
  working: string;
  readAloud: string;
  again: string;
}
const STAFF_WORDS: TalkWords = {
  intro:
    "Speak or type as a customer would. The agent answers from your live stock and prices, and sends order requests for you to approve.",
  start: "Start conversation",
  speak: "Speak",
  stop: "Stop and send",
  type: "Or type as the customer",
  working: "Working…",
  readAloud: "Speak replies to typed messages",
  again: "New conversation",
};

/** The conversation box. Staff use it to test the agent, and customers use it on the public shop page. */
export function AgentTalk({
  api,
  voiceReady,
  firstLanguage,
  fixedLanguage = false,
  words = STAFF_WORDS,
  onChanged,
}: {
  api: TalkApi;
  voiceReady: boolean;
  firstLanguage: AgentLanguage;
  fixedLanguage?: boolean;
  words?: TalkWords;
  onChanged?: () => void;
}) {
  const [chosen, setLanguage] = useState<AgentLanguage>(firstLanguage);
  const language = fixedLanguage ? firstLanguage : chosen;
  const [conversation, setConversation] = useState<string | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [text, setText] = useState("");
  const [speak, setSpeak] = useState(voiceReady);
  const [phase, setPhase] = useState<"idle" | "recording" | "working">("idle");
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which React would treat as a clean-up function.
    end.current?.scrollIntoView({ block: "nearest" });
  }, [lines, phase]);
  useEffect(
    () => () => {
      const active = recorder.current;
      if (active) {
        active.onstop = null;
        active.stream.getTracks().forEach((t) => t.stop());
      }
      player.current?.pause();
    },
    [],
  );

  async function begin() {
    setError(null);
    try {
      const started = await api.start(language);
      setConversation(started.id);
      setLines([{ role: "agent", text: started.reply }]);
    } catch (e) {
      setError(errorText(e));
    }
  }

  function show(reply: AgentReply) {
    setLines((c) => [
      ...c,
      ...(reply.heard ? [{ role: "caller" as const, text: reply.heard }] : []),
      { role: "agent", text: reply.reply, source: reply.source },
    ]);
    if (reply.voice_problem) setError(`The reply was not spoken. ${reply.voice_problem}`);
    if (reply.audio_base64) {
      const audio = new Audio(`data:${reply.audio_mime ?? "audio/mpeg"};base64,${reply.audio_base64}`);
      player.current = audio;
      audio.play().catch(() => setError("Tap anywhere on the page, then try again to hear the reply."));
    }
    onChanged?.();
  }

  async function run(task: () => Promise<AgentReply>) {
    setPhase("working");
    setError(null);
    try {
      show(await task());
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPhase("idle");
    }
  }

  function sendText() {
    const message = text.trim();
    if (!message || !conversation || phase !== "idle") return;
    setText("");
    setLines((c) => [...c, { role: "caller", text: message }]);
    void run(() => api.text(conversation, message, speak && voiceReady));
  }

  async function record() {
    if (!conversation) return;
    setError(null);
    player.current?.pause();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("This browser can't use the microphone here. The address must start with https:// or be localhost.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      const active = new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      const parts: Blob[] = [];
      const timer = setTimeout(() => active.state === "recording" && active.stop(), MAX_SECONDS * 1000);
      active.ondataavailable = (e) => e.data.size && parts.push(e.data);
      active.onstop = () => {
        clearTimeout(timer);
        stream.getTracks().forEach((t) => t.stop());
        recorder.current = null;
        const blob = new Blob(parts, { type: active.mimeType });
        void run(async () => api.voice(conversation, await toBase64(blob), active.mimeType || "audio/webm"));
      };
      recorder.current = active;
      active.start();
      setPhase("recording");
    } catch (e) {
      setError(
        (e as Error).name === "NotAllowedError"
          ? "Microphone permission is off. Allow it in the browser and try again."
          : "The microphone could not start.",
      );
    }
  }

  if (!conversation) {
    return (
      <div className={`max-w-xl space-y-4 rounded-lg border p-6 ${BORDER} ${PANEL}`}>
        <p className="text-sm">{words.intro}</p>
        {!fixedLanguage && (
          <Field label="Start in">
            <Select value={language} onChange={(e) => setLanguage(e.target.value as AgentLanguage)}>
              {Object.entries(LANGUAGE_NAMES).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {error && <Notice tone="error">{error}</Notice>}
        <Button variant="accent" onClick={() => void begin()}>
          {words.start}
        </Button>
      </div>
    );
  }

  return (
    <div className={`flex max-w-3xl flex-col rounded-lg border ${BORDER} ${PANEL}`}>
      <div className="h-[26rem] space-y-3 overflow-y-auto p-4" aria-live="polite">
        {lines.map((l, i) => (
          <div key={i} className={cn("max-w-[85%]", l.role === "caller" && "ml-auto")}>
            <p
              className={cn(
                "rounded-lg px-3 py-2 text-sm",
                l.role === "caller"
                  ? "bg-primary-brand text-white "
                  : "bg-light-surface-container-low dark:bg-dark-surface-container-high",
              )}
            >
              {l.text}
            </p>
            {l.source && <p className={`mt-1 text-xs ${MUTED}`}>From {l.source}</p>}
          </div>
        ))}
        {phase === "working" && <p className={`text-sm ${MUTED}`}>{words.working}</p>}
        <div ref={end} />
      </div>
      <div className={`space-y-3 border-t p-4 ${BORDER}`}>
        {error && <Notice tone="error">{error}</Notice>}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            sendText();
          }}
        >
          {phase === "recording" ? (
            <Button type="button" variant="danger" onClick={() => recorder.current?.stop()}>
              <Square className="h-4 w-4" /> {words.stop}
            </Button>
          ) : (
            <Button
              type="button"
              variant="accent"
              disabled={!voiceReady || phase !== "idle"}
              onClick={() => void record()}
            >
              <Mic className="h-4 w-4" /> {words.speak}
            </Button>
          )}
          <Input
            value={text}
            maxLength={1000}
            aria-label={words.type}
            placeholder={words.type}
            onChange={(e) => setText(e.target.value)}
          />
          <Button type="submit" variant="outline" aria-label="Send" disabled={phase !== "idle" || !text.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
        <div className={`flex flex-wrap items-center justify-between gap-3 text-xs ${MUTED}`}>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={speak && voiceReady}
              disabled={!voiceReady}
              onChange={(e) => setSpeak(e.target.checked)}
            />
            {words.readAloud}
          </label>
          <button type="button" className="underline" disabled={phase !== "idle"} onClick={() => setConversation(null)}>
            {words.again}
          </button>
        </div>
      </div>
    </div>
  );
}
