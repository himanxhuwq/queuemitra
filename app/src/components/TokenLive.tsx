"use client";

import Link from "next/link";
import { useState } from "react";
import { phoneSchema, type OkResponse, type TokenResponse } from "@/lib/contracts";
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
          <div className="qm-skeleton h-32 w-64" />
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
        <p className="mt-2 text-lg text-ink-2">{notFound ? "" : t(errorKey(poll.status ?? 0))}</p>
        <Link
          href="/"
          className="mt-6 inline-flex h-14 items-center gap-2 rounded-lg bg-accent px-6 text-lg font-semibold text-white hover:bg-accent-strong"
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
        <p role="status" className="mb-4 rounded-lg border border-warn-line bg-warn-soft px-4 py-2 text-base font-medium text-warn">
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

      <section aria-labelledby="token-code" className="rounded-xl border border-line bg-white p-6 shadow-panel sm:p-8">
        <h1 id="token-code" className="text-center">
          <span className="block text-lg font-medium text-ink-2">{t("yourToken")}</span>
          <span className="tabular mt-2 block text-7xl font-bold tracking-tight text-accent-strong sm:text-8xl lg:text-9xl">
            {token.code}
          </span>
        </h1>

        {waiting ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg bg-surface p-4 text-center">
              <p className="text-2xl font-bold text-ink sm:text-3xl">{peopleText}</p>
            </div>
            <div className="rounded-lg bg-surface p-4 text-center">
              <p className="text-sm font-medium text-ink-2">{t("waitLabel")}</p>
              <p className="text-2xl font-bold text-ink sm:text-3xl">{t("aboutMin", { n: token.estWaitMin })}</p>
            </div>
          </div>
        ) : null}

        <dl className="mt-8 grid gap-4 border-t border-line pt-6 text-base sm:grid-cols-2">
          <div>
            <dt className="text-sm text-ink-2">{t("department")}</dt>
            <dd className="text-lg font-semibold text-ink">{deptLabel(lang, prefix, token.deptName)}</dd>
          </div>
          <div>
            <dt className="text-sm text-ink-2">{t("room")}</dt>
            <dd className="text-lg font-semibold text-ink">{token.room}</dd>
          </div>
          <div>
            <dt className="text-sm text-ink-2">{t("doctor")}</dt>
            <dd className="text-lg font-semibold text-ink">{token.doctor}</dd>
          </div>
          <div>
            <dt className="text-sm text-ink-2">{t("yourTime")}</dt>
            <dd className="tabular text-lg font-semibold text-ink">{formatTime(token.slotStart, lang)}</dd>
          </div>
        </dl>

        <p className="mt-6 flex items-center gap-2 text-sm text-ink-2">
          <span aria-hidden="true" className="qm-pulse size-2 rounded-full bg-accent" />
          {t("live", { time: poll.updatedAt ? formatTimeWithSeconds(poll.updatedAt, lang) : "" })}
        </p>
      </section>

      {waiting && poll.updatedAt ? (
        <LeavePlanner estWaitMin={token.estWaitMin} slotStart={token.slotStart} now={poll.updatedAt} />
      ) : null}
      {waiting ? <CancelToken code={token.code} onDone={poll.refresh} /> : null}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 lg:py-12">{children}</main>;
}

function Banner({ tone, children }: { tone: "accent" | "warn" | "danger" | "neutral"; children: React.ReactNode }) {
  const cls = {
    accent: "bg-accent text-white",
    warn: "border border-warn-line bg-warn-soft text-warn",
    danger: "border border-danger bg-danger-soft text-danger",
    neutral: "border border-line bg-surface text-ink",
  }[tone];
  return (
    <p role="status" className={`mb-4 rounded-xl px-6 py-4 text-xl font-bold ${cls}`}>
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
    <section className="mt-6 rounded-xl border border-line p-6">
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
        className="tabular mt-2 h-14 w-32 rounded-lg border-2 border-control px-4 text-lg text-ink"
      />
      {result ? (
        <p aria-live="polite" className="mt-4 text-2xl font-bold text-accent-strong">
          {result}
        </p>
      ) : null}
    </section>
  );
}

function CancelToken({ code, onDone }: { code: string; onDone: () => void }) {
  const { t } = useLang();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!phoneSchema.safeParse(phone).success) {
      setError(t("errPhone"));
      return;
    }
    setBusy(true);
    setError(null);
    const res = await postJSON<OkResponse>(`/api/token/${encodeURIComponent(code)}/cancel`, { phone });
    setBusy(false);
    if (!res.ok) {
      setError(res.status === 400 || res.status === 401 || res.status === 403 ? t("errPhone") : t(errorKey(res.status)));
      return;
    }
    onDone();
  }

  return (
    <details className="mt-6 rounded-xl border border-line p-6">
      <summary className="cursor-pointer text-base font-semibold text-ink">{t("cancelTitle")}</summary>
      <form onSubmit={submit} noValidate className="mt-4 flex flex-col gap-2">
        <label htmlFor="cancel-phone" className="text-base text-ink">
          {t("phoneLabel")}
        </label>
        <input
          id="cancel-phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={14}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "cancel-err" : undefined}
          className="tabular h-14 rounded-lg border-2 border-control px-4 text-lg text-ink"
        />
        {error ? (
          <p id="cancel-err" role="alert" className="text-base font-medium text-danger">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={busy}
          className="mt-2 inline-flex h-12 w-fit items-center gap-2 rounded-lg border-2 border-danger px-4 font-semibold text-danger hover:bg-danger-soft disabled:opacity-60"
        >
          <CloseIcon />
          {t("cancelBtn")}
        </button>
      </form>
    </details>
  );
}
