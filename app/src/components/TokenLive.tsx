"use client";

import Link from "next/link";
import { useState } from "react";
import { phoneSchema, type OkResponse, type OtpSendResponse, type TokenResponse } from "@/lib/contracts";
import { deptLabel } from "@/lib/i18n";
import { postJSON } from "./api";
import { errorKey, formatTime, formatTimeWithSeconds } from "./format";
import { ClockIcon, CloseIcon, TicketIcon } from "./icons";
import { useLang } from "./LanguageProvider";
import { usePoll } from "./usePoll";

export function TokenLive({ code }: { code: string }) {
  const { t, lang } = useLang();
  const poll = usePoll<TokenResponse>(`/api/token/${encodeURIComponent(code)}`);
  const token = poll.data?.token ?? null;

  if (poll.loading && !token) {
    return (
      <Shell>
        <h1 className="sr-only">{t("yourToken")}</h1>
        <div aria-busy="true" aria-label={t("loading")} className="space-y-4">
          <div className="qm-skeleton h-6 w-32" />
          <div className="h-64 w-full rounded-ticket bg-signal-soft" />
          <div className="qm-skeleton h-24 w-full" />
        </div>
      </Shell>
    );
  }

  if (!token) {
    const notFound = poll.status === 404 || poll.status === 400;
    return (
      <Shell>
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          {notFound ? t("tokenNotFound", { code }) : t("loadError")}
        </h1>
        <p className="mt-2 text-lg text-muted">{notFound ? "" : t(errorKey(poll.status ?? 0))}</p>
        <Link
          href="/"
          className="mt-6 inline-flex h-tap-lg items-center gap-2 rounded-md bg-accent px-6 text-xl font-semibold text-white hover:bg-accent-strong"
        >
          <TicketIcon />
          {t("getToken")}
        </Link>
      </Shell>
    );
  }

  const prefix = token.code.split("-")[0] ?? "";
  const waiting = token.status === "waiting";
  const peopleText =
    token.position === 0 ? t("noOneBefore") : token.position === 1 ? t("peopleBeforeOne") : t("peopleBefore", { n: token.position });

  return (
    <Shell>
      {poll.error ? (
        <p role="status" className="mb-4 rounded-md border border-signal bg-signal-soft px-4 py-2 text-base font-medium text-ink">
          {t("reconnecting")}
        </p>
      ) : null}

      {token.status === "serving" ? (
        <Banner tone="accent">{t("yourTurn", { room: token.room })}</Banner>
      ) : waiting && token.nearTurn ? (
        <Banner tone="accent">{t("nearTurn", { room: token.room })}</Banner>
      ) : null}
      {token.status === "done" ? <Banner tone="neutral">{t("statusDone")}</Banner> : null}
      {token.status === "skipped" ? <Banner tone="danger">{t("statusSkipped")}</Banner> : null}
      {token.status === "cancelled" ? <Banner tone="neutral">{t("statusCancelled")}</Banner> : null}
      {token.paused && (waiting || token.status === "serving") ? <Banner tone="warn">{t("paused")}</Banner> : null}

      <div className="grid items-start gap-6 lg:grid-cols-2 lg:gap-12">
      <section aria-labelledby="token-code">
        <div className="ticket-shadow">
          <div className="animate-ticket-print text-ink">
            <div className="ticket-top rounded-t-ticket bg-signal px-6 pt-6 pb-6 sm:px-8 sm:pt-8">
              <h1 id="token-code">
                <span className="block text-body font-semibold text-ink">{t("yourToken")}</span>
                <span className="token-code tabular mt-2 block text-7xl text-ink md:text-8xl">{token.code}</span>
              </h1>
            </div>
            <div className="ticket-stub rounded-b-ticket border-t-2 border-dashed border-ink bg-signal px-6 pt-6 pb-6 sm:px-8 sm:pb-8">
              <p className="font-display text-xl font-bold text-ink">
                {deptLabel(lang, prefix, token.deptName)}, {token.room}
              </p>
              <p className="text-body text-ink">
                {token.doctor}. <span className="tabular">{formatTime(token.slotStart, lang)}</span>
              </p>
            </div>
          </div>
        </div>

        {waiting ? (
          <div className="mt-8 grid gap-2" aria-live="polite">
            <p key={`p${token.position}`} className="animate-number-in font-display text-2xl font-bold text-ink sm:text-3xl">
              {peopleText}
            </p>
            <p key={`w${token.estWaitMin}`} className="animate-number-in font-display text-2xl font-bold text-ink sm:text-3xl">
              {t("aboutMin", { n: token.estWaitMin })}
            </p>
          </div>
        ) : null}

        <dl className="sr-only">
          <dt>{t("department")}</dt>
          <dd>{deptLabel(lang, prefix, token.deptName)}</dd>
          <dt>{t("room")}</dt>
          <dd>{token.room}</dd>
          <dt>{t("doctor")}</dt>
          <dd>{token.doctor}</dd>
          <dt>{t("yourTime")}</dt>
          <dd>{formatTime(token.slotStart, lang)}</dd>
        </dl>

        <p className="mt-6 flex items-center gap-2 text-base text-muted">
          <span aria-hidden="true" className="qm-pulse size-2 rounded-full bg-accent" />
          {t("live", { time: poll.updatedAt ? formatTimeWithSeconds(poll.updatedAt, lang) : "" })}
        </p>
      </section>

      {waiting ? (
        <div className="[&>*:first-child]:mt-0 lg:pt-2">
          {poll.updatedAt ? <LeavePlanner estWaitMin={token.estWaitMin} slotStart={token.slotStart} now={poll.updatedAt} /> : null}
          <CancelToken code={token.code} onDone={poll.refresh} />
        </div>
      ) : null}
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 lg:px-8 lg:py-12">{children}</main>;
}

function Banner({ tone, children }: { tone: "accent" | "warn" | "danger" | "neutral"; children: React.ReactNode }) {
  const cls = {
    accent: "bg-signal text-ink",
    warn: "border border-signal bg-signal-soft text-ink",
    danger: "border border-danger bg-danger-soft text-danger",
    neutral: "border border-line bg-paper text-ink",
  }[tone];
  return (
    <p role="status" className={`mb-6 rounded-md px-6 py-4 font-display text-xl font-bold ${cls}`}>
      {children}
    </p>
  );
}

function LeavePlanner({ estWaitMin, slotStart, now }: { estWaitMin: number; slotStart: string; now: number }) {
  const { t, lang } = useLang();
  const [travel, setTravel] = useState("");
  const minutes = Number.parseInt(travel, 10);
  let result: string | null = null;
  if (Number.isFinite(minutes) && minutes >= 0) {
    // Expected turn = the later of (now + live wait) and the booked slot time.
    const turnAt = Math.max(now + estWaitMin * 60_000, new Date(slotStart).getTime() || 0);
    const leaveAt = turnAt - minutes * 60_000;
    result = leaveAt <= now ? t("leaveNow") : t("leaveAt", { time: formatTime(leaveAt, lang) });
  }
  return (
    <section className="mt-6 rounded-md border border-line p-6">
      <label htmlFor="travel" className="flex items-center gap-2 text-base font-semibold text-ink">
        <ClockIcon />
        {t("travelLabel")}
      </label>
      <input
        id="travel"
        type="number"
        inputMode="numeric"
        min={0}
        max={600}
        value={travel}
        onChange={(e) => setTravel(e.target.value)}
        className="tabular mt-2 h-14 w-32 rounded-md border-2 border-line-strong px-4 text-lg text-ink"
      />
      {result ? (
        <p aria-live="polite" className="mt-4 text-2xl font-bold text-accent-strong">
          {result}
        </p>
      ) : null}
    </section>
  );
}

const CONTACT_LABEL = {
  en: "Mobile number or email you booked with",
  hi: "बुकिंग वाला मोबाइल नंबर या ईमेल",
  bn: "বুকিংয়ের মোবাইল নম্বর বা ইমেল",
} as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function CancelToken({ code, onDone }: { code: string; onDone: () => void }) {
  const { t, lang } = useLang();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [otpFor, setOtpFor] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [demoCode, setDemoCode] = useState<string | null>(null);

  async function sendCode(clean: string) {
    setBusy(true);
    setError(null);
    const isEmail = clean.includes("@");
    const res = await postJSON<OtpSendResponse>("/api/otp/send", isEmail ? { channel: "email", email: clean } : { channel: "sms", phone: clean });
    setBusy(false);
    if (!res.ok) {
      setError(t(errorKey(res.status)));
      return;
    }
    setOtpFor(clean);
    setOtp("");
    setDemoCode(res.data.demoCode ?? null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    // Booked with an email: the code goes there. Otherwise it's the mobile number.
    const raw = phone.trim();
    const parsed = raw.includes("@") ? (EMAIL_RE.test(raw) ? { success: true as const, data: raw.toLowerCase() } : { success: false as const }) : phoneSchema.safeParse(raw);
    if (!parsed.success) {
      setError(t("errPhone"));
      return;
    }
    const clean = parsed.data;
    const contactBody = clean.includes("@") ? { email: clean } : { phone: clean };
    if (otpFor !== clean) {
      await sendCode(clean);
      return;
    }
    if (!/^\d{6}$/.test(otp)) {
      setError(t("errOtp"));
      return;
    }
    setBusy(true);
    setError(null);
    const check = await postJSON<unknown>("/api/otp/verify", { ...contactBody, code: otp });
    if (!check.ok) {
      setBusy(false);
      setError(check.status === 400 ? t("otpWrong") : t(errorKey(check.status)));
      return;
    }
    const res = await postJSON<OkResponse>(`/api/token/${encodeURIComponent(code)}/cancel`, contactBody);
    setBusy(false);
    if (!res.ok) {
      setError(res.status === 400 || res.status === 401 || res.status === 403 ? t("errPhone") : t(errorKey(res.status)));
      return;
    }
    onDone();
  }

  return (
    <details className="mt-6 rounded-md border border-line p-6">
      <summary className="cursor-pointer text-base font-semibold text-ink">{t("cancelTitle")}</summary>
      <form onSubmit={submit} noValidate className="mt-4 flex flex-col gap-2">
        <label htmlFor="cancel-phone" className="text-base text-ink">
          {CONTACT_LABEL[lang]}
        </label>
        <input
          id="cancel-phone"
          type="text"
          autoComplete="email"
          maxLength={120}
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value);
            setOtpFor(null);
            setDemoCode(null);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "cancel-err" : undefined}
          className="tabular h-14 rounded-md border-2 border-line-strong px-4 text-lg text-ink"
        />
        {otpFor ? (
          <>
            <label htmlFor="cancel-otp" className="mt-2 text-base text-ink">
              {t("otpLabel")} ({otpFor.includes("@") ? `${otpFor.slice(0, 2)}•••@${otpFor.split("@")[1]}` : `••${otpFor.slice(-4)}`})
            </label>
            <input
              id="cancel-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              className="tabular h-14 w-full max-w-60 rounded-md border-2 border-line-strong px-4 font-mono text-2xl tracking-[0.4em] text-ink"
            />
            {demoCode ? <p className="text-sm font-medium text-ink">{t("otpDemo", { code: demoCode })}</p> : null}
          </>
        ) : null}
        {error ? (
          <p id="cancel-err" role="alert" className="text-base font-medium text-danger">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={busy}
          className="mt-2 inline-flex h-12 w-fit items-center gap-2 rounded-md border-2 border-danger px-4 font-semibold text-danger hover:bg-danger-soft disabled:opacity-60"
        >
          <CloseIcon />
          {otpFor ? t("cancelBtn") : t("otpSend")}
        </button>
      </form>
    </details>
  );
}
