"use client";

import Link from "next/link";
import { useEffect, useImperativeHandle, useRef, useState, useSyncExternalStore, type Ref } from "react";
import type { AgentAction, AgentResponse, TokenView } from "@/lib/contracts";
import { deptLabel, SPEECH_LOCALE, type Lang } from "@/lib/i18n";
import { postJSON } from "./api";
import { errorKey, formatTime } from "./format";
import { ChatIcon, CheckIcon, CloseIcon, HourglassIcon, MicIcon, PhoneIcon, SendIcon, TicketIcon } from "./icons";
import { useLang } from "./LanguageProvider";

// ---------- Voice support (Chrome webkitSpeechRecognition + speechSynthesis) ----------

type RecognitionResultList = ArrayLike<ArrayLike<{ transcript: string }>>;
type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { results: RecognitionResultList }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionCtor = new () => Recognition;

function getRecognition(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const noopSubscribe = () => () => {};

/** Voice is shown only when BOTH listening and speaking work (AC-05: no broken mic button). */
export function useVoiceSupported(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => getRecognition() !== null && "speechSynthesis" in window,
    () => false,
  );
}

function speak(text: string, lang: Lang) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = SPEECH_LOCALE[lang];
  const voice = synth.getVoices().find((v) => v.lang.replace("_", "-").toLowerCase().startsWith(lang));
  if (voice) utter.voice = voice;
  utter.rate = 0.95;
  synth.speak(utter);
}

const isDesktopQuery = "(min-width: 1024px)";
function subscribeDesktop(cb: () => void) {
  const mq = window.matchMedia(isDesktopQuery);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

// ---------- Types ----------

type ChatMsg = {
  id: number;
  role: "user" | "model";
  text: string;
  token?: TokenView;
  offline?: boolean;
  local?: boolean; // not sent back to the model (greeting, offline notices)
};

type ActivityItem = AgentAction & { id: number; turn: number };

export type AgentHandle = { openAndListen: () => void; open: () => void };

const ISO_RE = /^\d{4}-\d{2}-\d{2}T/;

function shortArgs(args: Record<string, unknown>, lang: Lang): string {
  const parts = Object.values(args).map((v) => {
    if (typeof v === "string") return ISO_RE.test(v) ? formatTime(v, lang) : v;
    if (typeof v === "number" || typeof v === "boolean") return String(v);
    return JSON.stringify(v);
  });
  const joined = parts.join(", ");
  return joined.length > 64 ? `${joined.slice(0, 61)}...` : joined;
}

// ---------- Component ----------

export function AgentPanel({ ref, onUseForm }: { ref?: Ref<AgentHandle>; onUseForm: () => void }) {
  const { t, lang } = useLang();
  const voiceOk = useVoiceSupported();
  const isDesktop = useSyncExternalStore(subscribeDesktop, () => window.matchMedia(isDesktopQuery).matches, () => false);

  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const open = userOpen ?? isDesktop;

  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [emergency, setEmergency] = useState(false);
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [readAloud, setReadAloud] = useState(true);

  const idRef = useRef(1);
  const turnRef = useRef(0);
  const recRef = useRef<Recognition | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const activityRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const msgsRef = useRef<ChatMsg[]>([]);

  useEffect(() => {
    msgsRef.current = msgs;
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [msgs, sending]);

  useEffect(() => {
    activityRef.current?.scrollTo({ top: activityRef.current.scrollHeight });
  }, [activity]);

  useEffect(() => () => recRef.current?.abort(), []);

  async function send(raw: string, viaVoice = false) {
    const text = raw.trim().slice(0, 500);
    if (!text || sending) return;
    const userMsg: ChatMsg = { id: idRef.current++, role: "user", text };
    const history = [...msgsRef.current, userMsg]
      .filter((m) => !m.local)
      .slice(-20)
      .map((m) => ({ role: m.role, text: m.text.slice(0, 500) }));
    setMsgs((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);
    const turn = ++turnRef.current;

    const res = await postJSON<AgentResponse>("/api/agent", { messages: history, lang });
    setSending(false);

    if (res.ok) {
      const data = res.data;
      setMsgs((prev) => [...prev, { id: idRef.current++, role: "model", text: data.reply, token: data.token }]);
      if (data.actions?.length) {
        setActivity((prev) => [...prev, ...data.actions.map((a) => ({ ...a, id: idRef.current++, turn }))]);
      }
      if (data.emergency) setEmergency(true);
      if ((viaVoice || readAloud) && voiceOk) speak(data.reply, lang);
      return;
    }

    // 429 / 503 carry a ready-made reply in the chosen language; anything else gets ours.
    const body = (res.body ?? {}) as { reply?: unknown; actions?: unknown };
    const fallback = res.status === 503 ? t("assistantOffline") : t(errorKey(res.status));
    const reply = typeof body.reply === "string" && body.reply ? body.reply : fallback;
    setMsgs((prev) => [...prev, { id: idRef.current++, role: "model", text: reply, offline: true, local: true }]);
    if ((viaVoice || readAloud) && voiceOk) speak(reply, lang);
  }

  function startListening() {
    const Ctor = getRecognition();
    if (!Ctor || sending) return;
    if (listening) {
      recRef.current?.stop();
      return;
    }
    window.speechSynthesis?.cancel();
    setMicError(null);
    const rec = new Ctor();
    rec.lang = SPEECH_LOCALE[lang];
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;
    rec.onresult = (e) => {
      const transcript = Array.from(e.results)
        .map((r) => r[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (transcript) void send(transcript, true);
    };
    rec.onerror = (e) => {
      setMicError(e.error === "not-allowed" || e.error === "service-not-allowed" ? t("micBlocked") : t("micNoSpeech"));
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }

  useImperativeHandle(ref, () => ({
    open: () => {
      setUserOpen(true);
      requestAnimationFrame(() => inputRef.current?.focus());
    },
    openAndListen: () => {
      setUserOpen(true);
      startListening();
    },
  }));

  function close() {
    recRef.current?.abort();
    setUserOpen(false);
  }

  function goToForm() {
    if (!isDesktop) setUserOpen(false);
    onUseForm();
  }

  const greeting: ChatMsg = { id: 0, role: "model", text: t("greeting"), local: true };
  const shown = [greeting, ...msgs];

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setUserOpen(true);
          requestAnimationFrame(() => inputRef.current?.focus());
        }}
        className="qm-transition fixed bottom-20 right-4 z-40 hidden h-tap-lg items-center gap-2 rounded-md bg-accent px-6 text-xl font-semibold text-white shadow-float hover:bg-accent-strong active:translate-y-px lg:bottom-6 lg:right-6 lg:inline-flex"
      >
        <ChatIcon />
        {t("openAssistant")}
      </button>
    );
  }

  return (
    <aside
      aria-label={t("agentTitle")}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !isDesktop) close();
      }}
      className="fixed inset-x-0 top-0 bottom-14 z-40 flex flex-col bg-surface lg:inset-x-auto lg:top-20 lg:right-6 lg:bottom-6 lg:w-md lg:rounded-ticket lg:border lg:border-line lg:shadow-float"
    >
      <div className="flex items-start gap-2 border-b border-line px-4 py-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold tracking-tight text-ink">{t("agentTitle")}</h2>
          <p className="text-sm text-muted">{t("agentSub")}</p>
        </div>
        <button
          type="button"
          onClick={close}
          className="qm-transition inline-flex h-12 items-center gap-2 rounded-md px-2 text-base font-medium text-muted hover:bg-paper hover:text-ink"
        >
          <CloseIcon />
          {t("close")}
        </button>
      </div>

      {emergency ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 bg-danger px-4 py-4 text-white">
          <p className="min-w-0 flex-1 text-lg font-bold">{t("emergencyBanner")}</p>
          <a
            href="tel:112"
            className="inline-flex h-12 items-center gap-2 rounded-md bg-surface px-4 text-base font-bold text-danger hover:bg-danger-soft"
          >
            <PhoneIcon />
            {t("call112")}
          </a>
          <button
            type="button"
            onClick={() => setEmergency(false)}
            className="inline-flex size-12 items-center justify-center rounded-md text-white hover:bg-surface/15"
          >
            <CloseIcon />
            <span className="sr-only">{t("close")}</span>
          </button>
        </div>
      ) : null}

      <div ref={listRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite" aria-relevant="additions">
        {shown.map((m) => (
          <div key={m.id} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div
              className={`max-w-[88%] rounded-md px-4 py-2 text-body ${
                m.role === "user"
                  ? "border-2 border-line-strong bg-surface text-ink"
                  : m.offline
                    ? "border border-signal bg-signal-soft text-ink"
                    : "bg-accent-soft text-ink"
              }`}
            >
              <p className="whitespace-pre-wrap">{m.text}</p>
              {m.token ? <TokenMini token={m.token} /> : null}
              {m.offline ? (
                <button
                  type="button"
                  onClick={goToForm}
                  className="mt-2 inline-flex h-12 items-center gap-2 rounded-md border-2 border-ink bg-surface px-4 font-semibold text-ink hover:bg-paper"
                >
                  <TicketIcon />
                  {t("useForm")}
                </button>
              ) : null}
            </div>
          </div>
        ))}
        {sending ? (
          <div className="flex justify-start">
            <p className="qm-dots rounded-md bg-paper px-4 py-2 text-base text-muted">
              {t("thinking")} <span>.</span>
              <span>.</span>
              <span>.</span>
            </p>
          </div>
        ) : null}
        {msgs.length === 0 ? (
          <div className="flex flex-wrap gap-2 pt-2">
            {[t("suggestion1"), t("suggestion2")].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void send(s)}
                className="qm-transition min-h-tap rounded-md border-2 border-accent bg-surface px-4 py-2 text-left text-base text-accent-strong hover:bg-accent-soft"
              >
                {s}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <section aria-labelledby="activity-title" data-surface="dark" className="bg-board px-4 py-2 text-board-text">
        <h3 id="activity-title" className="flex items-center justify-between text-base font-semibold text-board-text">
          <span>{t("activityTitle")}</span>
          <span className="tabular font-normal text-board-muted">{t("stepsN", { n: activity.length })}</span>
        </h3>
        {activity.length === 0 && !sending ? (
          <p className="py-2 text-base text-board-muted">{t("activityEmpty")}</p>
        ) : (
          <ol ref={activityRef} className="max-h-36 space-y-1 overflow-y-auto py-2 lg:max-h-44">
            {activity.map((a) => (
              <li key={a.id} className="flex gap-2 text-base">
                <span className={`mt-1 shrink-0 ${a.ok ? "text-signal" : "text-danger-soft"}`}>
                  {a.ok ? <CheckIcon className="size-5" /> : <CloseIcon className="size-5" />}
                  <span className="sr-only">{a.ok ? t("stepOk") : t("stepFailed")}</span>
                </span>
                <span className="min-w-0">
                  <code className="font-mono text-base break-all text-board-text">
                    {a.tool}({shortArgs(a.args ?? {}, lang)})
                  </code>
                  <span className="block font-mono text-board-muted">{a.summary}</span>
                </span>
              </li>
            ))}
            {sending ? (
              <li className="flex gap-2 text-base">
                <span className="qm-pulse mt-1 shrink-0 text-signal">
                  <HourglassIcon className="size-5" />
                </span>
                <span className="font-mono text-board-muted">{t("activityRunning")}</span>
              </li>
            ) : null}
          </ol>
        )}
      </section>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="border-t border-line p-4"
      >
        {voiceOk ? (
          <button
            type="button"
            onClick={startListening}
            disabled={sending}
            aria-pressed={listening}
            className={`qm-transition mb-2 inline-flex h-tap-lg w-full items-center justify-center gap-2 rounded-md text-lg font-semibold active:translate-y-px disabled:opacity-60 ${
              listening ? "bg-accent-strong text-white animate-listen" : "bg-accent text-white hover:bg-accent-strong"
            }`}
          >
            <MicIcon className={`size-6 ${listening ? "qm-pulse" : ""}`} />
            {listening ? `${t("listening")} (${t("stop")})` : t("speakBtn")}
          </button>
        ) : null}
        {micError ? (
          <p role="alert" className="mb-2 text-sm font-medium text-danger">
            {micError}
          </p>
        ) : null}
        <div className="flex items-end gap-2">
          <label htmlFor="agent-input" className="sr-only">
            {t("messageLabel")}
          </label>
          <textarea
            id="agent-input"
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(input);
              }
            }}
            rows={1}
            maxLength={500}
            placeholder={t("messageLabel")}
            className="min-h-12 flex-1 resize-none rounded-md border-2 border-line-strong px-4 py-2 text-base text-ink placeholder:text-muted"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="qm-transition inline-flex h-12 items-center gap-2 rounded-md bg-accent px-4 text-base font-semibold text-white hover:bg-accent-strong disabled:opacity-60"
          >
            <SendIcon className="size-5" />
            {t("send")}
          </button>
        </div>
        {voiceOk ? (
          <label className="mt-2 flex min-h-10 items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              checked={readAloud}
              onChange={(e) => {
                setReadAloud(e.target.checked);
                if (!e.target.checked) window.speechSynthesis?.cancel();
              }}
              className="size-5 accent-accent"
            />
            {t("readAloud")}
          </label>
        ) : null}
      </form>
    </aside>
  );
}

function TokenMini({ token }: { token: TokenView }) {
  const { t, lang } = useLang();
  const prefix = token.code.split("-")[0] ?? "";
  return (
    <div className="mt-2 rounded-ticket bg-signal p-4 text-ink shadow-ticket animate-ticket-print">
      <p className="text-base font-semibold text-ink">{t("yourToken")}</p>
      <p className="token-code tabular text-5xl text-ink">{token.code}</p>
      <p className="mt-1 text-base font-medium">
        {deptLabel(lang, prefix, token.deptName)}, {token.room}
      </p>
      <p className="text-base text-ink">
        {formatTime(token.slotStart, lang)}.{" "}
        {token.position === 0
          ? t("noOneBefore")
          : token.position === 1
            ? t("peopleBeforeOne")
            : t("peopleBefore", { n: token.position })}
        , {t("aboutMin", { n: token.estWaitMin })}
      </p>
      <Link
        href={`/token/${encodeURIComponent(token.code)}`}
        className="mt-2 inline-flex h-12 items-center gap-2 rounded-md bg-accent px-4 font-semibold text-white hover:bg-accent-strong"
      >
        <TicketIcon />
        {t("openToken")}
      </Link>
    </div>
  );
}
