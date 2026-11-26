"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { AgentAction, AgentResponse, TokenView } from "@/lib/contracts";
import { deptLabel, SPEECH_LOCALE, type Lang } from "@/lib/i18n";
import { postJSON } from "./api";
import { errorKey, formatTime } from "./format";
import { CloseIcon, MicIcon, PhoneIcon, SendIcon, TicketIcon } from "./icons";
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

function browserSpeak(text: string, lang: Lang) {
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

// ElevenLabs voice through /api/tts when the server has a key; otherwise the browser's own voice.
let currentAudio: HTMLAudioElement | null = null;
let speakSeq = 0;
let elevenOff = false; // the server said it has no ElevenLabs key: stop asking

function stopSpeaking() {
  speakSeq += 1;
  currentAudio?.pause();
  currentAudio = null;
  if (typeof window !== "undefined") window.speechSynthesis?.cancel();
}

async function speak(text: string, lang: Lang) {
  stopSpeaking();
  const seq = speakSeq;
  if (!elevenOff) {
    try {
      const res = await fetch("/api/tts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: text.slice(0, 600), lang }) });
      if (res.status === 501) elevenOff = true;
      if (res.ok) {
        const url = URL.createObjectURL(await res.blob());
        if (seq !== speakSeq) return URL.revokeObjectURL(url);
        const audio = new Audio(url);
        audio.onended = () => URL.revokeObjectURL(url);
        currentAudio = audio;
        await audio.play();
        return;
      }
    } catch {
      // fall back to the browser voice below
    }
  }
  if (seq === speakSeq) browserSpeak(text, lang);
}

// ---------- Types ----------

type ChatMsg = {
  id: number;
  role: "user" | "model";
  text: string;
  token?: TokenView;
  offline?: boolean;
  local?: boolean; // not sent back to the model (offline notices)
};

type ActivityItem = AgentAction & { id: number; turn: number };

// ---------- The assistant board (home hero) ----------

export function AgentBoard({ onUseForm, stacked = false }: { onUseForm: () => void; stacked?: boolean }) {
  const { t, lang } = useLang();
  const voiceOk = useVoiceSupported();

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
  const timelineRef = useRef<HTMLOListElement>(null);
  const msgsRef = useRef<ChatMsg[]>([]);

  useEffect(() => {
    msgsRef.current = msgs;
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [msgs, sending]);

  useEffect(() => {
    timelineRef.current?.scrollTo({ top: timelineRef.current.scrollHeight });
  }, [activity, sending]);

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
      // Demo mode (no SMS gateway): show the phone code in the chat. It is never sent to the model.
      const demo = data.actions?.find((a) => a.tool === "send_phone_code" && /demo/i.test(a.summary))?.summary.match(/(\d{6})\s*$/)?.[1];
      if (demo) setMsgs((prev) => [...prev, { id: idRef.current++, role: "model", text: t("otpDemo", { code: demo }), local: true }]);
      if (data.actions?.length) {
        setActivity((prev) => [...prev, ...data.actions.map((a) => ({ ...a, id: idRef.current++, turn }))]);
      }
      if (data.emergency) setEmergency(true);
      if ((viaVoice || readAloud) && voiceOk) void speak(data.reply, lang);
      return;
    }

    // 429 / 503 carry a ready-made reply in the chosen language; anything else gets ours.
    const body = (res.body ?? {}) as { reply?: unknown };
    const fallback = res.status === 503 ? t("assistantOffline") : t(errorKey(res.status));
    const reply = typeof body.reply === "string" && body.reply ? body.reply : fallback;
    setMsgs((prev) => [...prev, { id: idRef.current++, role: "model", text: reply, offline: true, local: true }]);
    if ((viaVoice || readAloud) && voiceOk) void speak(reply, lang);
  }

  function toggleListening() {
    const Ctor = getRecognition();
    if (!Ctor || sending) return;
    if (listening) {
      recRef.current?.stop();
      return;
    }
    stopSpeaking();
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

  const chips = [t("suggestion1"), t("suggestion2"), t("suggestion3")];

  return (
    <div className={stacked ? "flex flex-1 flex-col gap-6" : "grid gap-6 lg:grid-cols-5"}>
      {/* Board: conversation + input with the mic built in */}
      <section
        aria-label={t("agentTitle")}
        className={`flex min-h-96 flex-col overflow-hidden rounded-ticket bg-surface text-ink ${stacked ? "border border-line lg:min-h-[30rem] lg:flex-1" : "shadow-ticket lg:col-span-3"}`}
      >
        <div className={`flex items-center justify-between gap-4 border-b border-line px-6 ${stacked ? "py-3" : "py-4"}`}>
          <div>
            <h2 className="font-display text-xl font-bold text-ink">{t("agentTitle")}</h2>
            <p className={stacked ? "text-sm text-muted" : "text-base text-muted"}>{t("agentSub")}</p>
          </div>
          {voiceOk ? (
            <label className="flex min-h-tap shrink-0 items-center gap-2 text-base text-muted">
              <input
                type="checkbox"
                checked={readAloud}
                onChange={(e) => {
                  setReadAloud(e.target.checked);
                  if (!e.target.checked) stopSpeaking();
                }}
                className="size-5 accent-accent"
              />
              <span className="hidden sm:inline">{t("readAloud")}</span>
              <span className="sr-only sm:hidden">{t("readAloud")}</span>
            </label>
          ) : null}
        </div>

        {emergency ? (
          <div role="alert" className="flex flex-wrap items-center gap-4 bg-danger px-6 py-4 text-white">
            <p className="min-w-0 flex-1 font-display text-xl font-bold">{t("emergencyBanner")}</p>
            <a
              href="tel:112"
              className="inline-flex min-h-tap items-center gap-2 rounded-md bg-surface px-4 text-base font-bold text-danger hover:bg-danger-soft"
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

        <div ref={listRef} className={`max-h-96 min-h-48 flex-1 space-y-4 overflow-y-auto px-6 ${stacked ? "py-4 lg:h-0 lg:max-h-none lg:min-h-0" : "py-6"}`} aria-live="polite">
          <div className="flex justify-start">
            <p className="max-w-[88%] rounded-md bg-accent-soft px-4 py-2 text-body text-ink">{t("greeting")}</p>
          </div>
          {msgs.map((m) => (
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
                    onClick={onUseForm}
                    className="mt-2 inline-flex min-h-tap items-center gap-2 rounded-md border-2 border-accent bg-surface px-4 font-semibold text-accent-strong hover:bg-accent-soft"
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
              <p className="qm-dots rounded-md bg-accent-soft px-4 py-2 text-body text-muted">
                {t("thinking")} <span>.</span>
                <span>.</span>
                <span>.</span>
              </p>
            </div>
          ) : null}
        </div>

        {msgs.length === 0 ? (
          <div className={`flex flex-wrap gap-2 px-6 ${stacked ? "pb-3" : "pb-4"}`}>
            {chips.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => void send(c)}
                className={`qm-transition rounded-md border-2 border-accent bg-surface px-4 text-left font-semibold text-accent-strong hover:bg-accent-soft ${stacked ? "min-h-11 py-1 text-sm" : "min-h-tap py-2 text-base"}`}
              >
                {c}
              </button>
            ))}
          </div>
        ) : null}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
          className="border-t border-line p-4"
        >
          <div className="flex items-center gap-2 rounded-md border-2 border-line-strong bg-surface p-2 focus-within:border-accent">
            {voiceOk ? (
              <button
                type="button"
                onClick={toggleListening}
                disabled={sending}
                aria-pressed={listening}
                className={`qm-transition grid size-14 shrink-0 place-items-center rounded-full text-white disabled:bg-line disabled:text-muted ${
                  listening ? "animate-listen bg-accent-strong" : "bg-accent hover:bg-accent-strong"
                }`}
              >
                <MicIcon className={`size-7 ${listening ? "qm-pulse" : ""}`} />
                <span className="sr-only">{listening ? t("stop") : t("speakBtn")}</span>
              </button>
            ) : null}
            <label htmlFor="agent-input" className="sr-only">
              {t("messageLabel")}
            </label>
            <input
              id="agent-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={500}
              autoComplete="off"
              placeholder={listening ? t("listening") : t("askPlaceholder")}
              className="min-h-tap min-w-0 flex-1 bg-transparent px-2 text-body text-ink outline-none placeholder:text-muted"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="qm-transition inline-flex min-h-tap shrink-0 items-center gap-2 rounded-md bg-accent px-4 text-base font-semibold text-white hover:bg-accent-strong disabled:bg-line disabled:text-muted"
            >
              <SendIcon className="size-5" />
              {t("send")}
            </button>
          </div>
          {voiceOk ? (
            <p className={`mt-2 text-base text-muted ${stacked && !listening ? "lg:hidden" : ""}`}>{listening ? t("listening") : `${t("speakBtn")}: ${t("speakHint")}`}</p>
          ) : null}
          {micError ? (
            <p role="alert" className="mt-2 text-base font-medium text-danger">
              {micError}
            </p>
          ) : null}
        </form>
      </section>

    </div>
  );
}

function TokenMini({ token }: { token: TokenView }) {
  const { t, lang } = useLang();
  const prefix = token.code.split("-")[0] ?? "";
  return (
    <div className="ticket-shadow mt-4">
      <div className="animate-ticket-print rounded-ticket bg-signal p-4 text-ink">
        <p className="text-base font-semibold text-ink">{t("yourToken")}</p>
        <p className="token-code tabular text-5xl text-ink">{token.code}</p>
        <div aria-hidden="true" className="my-2 border-t-2 border-dashed border-ink" />
        <p className="font-display text-lg font-bold">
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
          className="mt-2 inline-flex min-h-tap items-center gap-2 rounded-md bg-accent px-4 font-semibold text-white hover:bg-accent-strong"
        >
          <TicketIcon />
          {t("openToken")}
        </Link>
      </div>
    </div>
  );
}
