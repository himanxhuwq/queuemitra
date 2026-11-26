"use client";

import { useState } from "react";
import type { StaffDeptQueue, StaffOverviewResponse, StaffSignedOutResponse, WalkinResponse } from "@/lib/contracts";
import { deptLabel } from "@/lib/i18n";
import { postJSON } from "./api";
import { errorKey, formatTime, formatTimeWithSeconds } from "./format";
import { CheckIcon, LockIcon, NextIcon, PauseIcon, PlayIcon, PlusIcon, SkipIcon, StarIcon } from "./icons";
import { useLang } from "./LanguageProvider";
import { usePoll } from "./usePoll";

type Notice = { kind: "ok" | "error"; text: string } | null;

export function StaffConsole() {
  const { t, lang } = useLang();
  const poll = usePoll<StaffOverviewResponse | StaffSignedOutResponse>("/api/staff/overview");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  // Signed out = 200 { signedIn: false } (current contract) or a 401 from an expired session.
  const signedOut = poll.status === 401 || poll.data?.signedIn === false;
  const overview = poll.data && poll.data.signedIn === true ? poll.data : null;

  async function act(key: string, url: string, body: unknown, okText?: string) {
    setBusy(key);
    setNotice(null);
    const res = await postJSON<unknown>(url, body);
    setBusy(null);
    if (!res.ok) {
      setNotice({ kind: "error", text: res.status === 400 || res.status === 409 ? res.error : t(errorKey(res.status)) });
      if (res.status === 401) void poll.refresh();
      return null;
    }
    setNotice({ kind: "ok", text: okText ?? t("actionDone") });
    await poll.refresh();
    return res.data;
  }

  if (poll.loading && !poll.data) {
    return (
      <Main>
        <h1 className="text-3xl font-bold tracking-tight text-ink">{t("staffTitle")}</h1>
        <div className="qm-skeleton mt-8 h-48 w-full" aria-busy="true" aria-label={t("loading")} />
      </Main>
    );
  }

  if (signedOut || !overview) {
    return (
      <Main>
        <PinLogin onSignedIn={() => void poll.refresh()} networkError={!signedOut && poll.error ? t(errorKey(poll.status ?? 0)) : null} />
      </Main>
    );
  }

  const departments = overview.departments;

  return (
    <Main wide>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">{t("staffTitle")}</h1>
          <p className="text-sm text-muted">
            {t("live", { time: poll.updatedAt ? formatTimeWithSeconds(poll.updatedAt, lang) : "" })}
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await postJSON("/api/staff/logout", {});
            void poll.refresh();
          }}
          className="inline-flex h-12 items-center gap-2 rounded-md border-2 border-ink px-4 font-semibold text-ink hover:bg-paper"
        >
          <LockIcon />
          {t("signOut")}
        </button>
      </div>

      <div aria-live="polite" className="min-h-0">
        {notice ? (
          <p
            role={notice.kind === "error" ? "alert" : "status"}
            className={`mt-4 rounded-md px-4 py-2 text-base font-medium ${
              notice.kind === "error" ? "border border-danger bg-danger-soft text-danger" : "border border-accent bg-accent-soft text-accent-strong"
            }`}
          >
            {notice.text}
          </p>
        ) : null}
      </div>

      <WalkinForm
        departments={departments}
        busy={busy === "walkin"}
        onAdd={async (body) => {
          const data = (await act("walkin", "/api/staff/walkin", body)) as WalkinResponse | null;
          if (data?.token) setNotice({ kind: "ok", text: t("walkinAdded", { code: data.token.code }) });
          return Boolean(data);
        }}
      />

      <ul className="mt-8 grid gap-6 xl:grid-cols-2">
        {departments.map((q) => (
          <DeptPanel key={q.dept.id} q={q} busy={busy} act={act} />
        ))}
      </ul>
    </Main>
  );
}

function Main({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <main className={`mx-auto w-full flex-1 px-4 py-8 lg:px-8 ${wide ? "max-w-7xl" : "max-w-md"}`}>{children}</main>
  );
}

function PinLogin({ onSignedIn, networkError }: { onSignedIn: () => void; networkError: string | null }) {
  const { t } = useLang();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!pin.trim() || busy) return;
    setBusy(true);
    setError(null);
    const res = await postJSON<unknown>("/api/staff/login", { pin: pin.trim() });
    setBusy(false);
    if (!res.ok) {
      setError(res.status === 401 || res.status === 400 ? t("errPin") : t(errorKey(res.status)));
      return;
    }
    setPin("");
    onSignedIn();
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-md border border-line p-6 shadow-md">
      <h1 className="text-2xl font-bold tracking-tight text-ink">{t("staffTitle")}</h1>
      {networkError ? (
        <p role="alert" className="mt-4 text-base text-danger">
          {networkError}
        </p>
      ) : null}
      <div className="mt-6 flex flex-col gap-2">
        <label htmlFor="pin" className="text-base font-semibold text-ink">
          {t("pinLabel")}
        </label>
        <input
          id="pin"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          maxLength={12}
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "pin-err" : undefined}
          className="tabular h-14 rounded-md border-2 border-line-strong px-4 text-xl tracking-widest text-ink"
        />
        {error ? (
          <p id="pin-err" role="alert" className="text-base font-medium text-danger">
            {error}
          </p>
        ) : null}
      </div>
      <button
        type="submit"
        disabled={busy}
        className="mt-6 inline-flex h-14 w-full items-center justify-center gap-2 rounded-md bg-accent px-6 text-lg font-semibold text-white hover:bg-accent-strong disabled:opacity-70"
      >
        <LockIcon />
        {t("signIn")}
      </button>
    </form>
  );
}

function WalkinForm({
  departments,
  busy,
  onAdd,
}: {
  departments: StaffDeptQueue[];
  busy: boolean;
  onAdd: (body: { name: string; dept: string; priority: boolean }) => Promise<boolean>;
}) {
  const { t, lang } = useLang();
  const [name, setName] = useState("");
  const [dept, setDept] = useState(departments[0]?.dept.id ?? "");
  const [priority, setPriority] = useState(false);
  const [error, setError] = useState(false);

  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (name.trim().length < 2) {
          setError(true);
          return;
        }
        setError(false);
        const ok = await onAdd({ name: name.trim(), dept, priority });
        if (ok) {
          setName("");
          setPriority(false);
        }
      }}
      className="mt-6 grid gap-4 rounded-md border border-line bg-paper p-4 md:grid-cols-[2fr_1.5fr_auto_auto] md:items-end"
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="wi-name" className="text-sm font-semibold text-ink">
          {t("nameLabel")}
        </label>
        <input
          id="wi-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          autoComplete="off"
          aria-invalid={error || undefined}
          aria-describedby={error ? "wi-err" : undefined}
          className="h-12 rounded-md border-2 border-line-strong bg-surface px-4 text-base text-ink"
        />
        {error ? (
          <p id="wi-err" className="text-sm font-medium text-danger">
            {t("errName")}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="wi-dept" className="text-sm font-semibold text-ink">
          {t("department")}
        </label>
        <select
          id="wi-dept"
          value={dept}
          onChange={(e) => setDept(e.target.value)}
          className="h-12 rounded-md border-2 border-line-strong bg-surface px-2 text-base text-ink"
        >
          {departments.map((q) => (
            <option key={q.dept.id} value={q.dept.id}>
              {deptLabel(lang, q.dept.prefix, q.dept.name)}
            </option>
          ))}
        </select>
      </div>
      <label className="flex h-12 items-center gap-2 text-base text-ink">
        <input type="checkbox" checked={priority} onChange={(e) => setPriority(e.target.checked)} className="size-5 accent-accent" />
        {t("priorityPatient")}
      </label>
      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-accent px-4 font-semibold text-white hover:bg-accent-strong disabled:opacity-70"
      >
        <PlusIcon />
        {t("addWalkin")}
      </button>
    </form>
  );
}

type Act = (key: string, url: string, body: unknown, okText?: string) => Promise<unknown>;

function DeptPanel({ q, busy, act }: { q: StaffDeptQueue; busy: string | null; act: Act }) {
  const { t, lang } = useLang();
  const d = q.dept;
  const isBusy = (k: string) => busy === k;
  const small =
    "inline-flex h-12 items-center gap-2 rounded-md border-2 px-4 text-base font-semibold disabled:opacity-60";

  return (
    <li className="rounded-md border border-line bg-surface p-6 shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-ink">{deptLabel(lang, d.prefix, d.name)}</h2>
          <p className="text-sm text-muted">
            {d.doctor}, {d.room}. {q.doneCount} {t("done").toLowerCase()}, {q.skippedCount} {t("skip").toLowerCase()}
          </p>
        </div>
        <button
          type="button"
          disabled={isBusy(`pause-${d.id}`)}
          onClick={() => act(`pause-${d.id}`, "/api/staff/pause", { dept: d.id, paused: !d.paused })}
          className={`${small} ${d.paused ? "border-signal bg-signal-soft text-ink" : "border-ink text-ink hover:bg-paper"}`}
        >
          {d.paused ? <PlayIcon /> : <PauseIcon />}
          {d.paused ? t("resume") : t("pauseDoctor")}
        </button>
      </div>

      {d.paused ? (
        <p className="mt-4 rounded-md border border-signal bg-signal-soft px-4 py-2 text-base font-semibold text-ink">{t("pausedShort")}</p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-4 rounded-md bg-accent-soft p-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-muted">{t("nowServing")}</p>
          {q.nowServing ? (
            <p className="text-ink">
              <span className="tabular text-4xl font-bold tracking-tight text-accent-strong">{q.nowServing.code}</span>{" "}
              <span className="text-lg font-semibold">{q.nowServing.forName ?? q.nowServing.name}</span>
            </p>
          ) : (
            <p className="text-lg text-muted">{t("nobodyServing")}</p>
          )}
        </div>
        {q.nowServing ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isBusy(`done-${q.nowServing.code}`)}
              onClick={() => act(`done-${q.nowServing!.code}`, "/api/staff/done", { code: q.nowServing!.code })}
              className={`${small} border-accent bg-surface text-accent-strong hover:bg-accent-soft`}
            >
              <CheckIcon />
              {t("done")}
            </button>
            <button
              type="button"
              disabled={isBusy(`skip-${q.nowServing.code}`)}
              onClick={() => act(`skip-${q.nowServing!.code}`, "/api/staff/skip", { code: q.nowServing!.code })}
              className={`${small} border-ink bg-surface text-ink hover:bg-paper`}
            >
              <SkipIcon />
              {t("skip")}
            </button>
          </div>
        ) : null}
      </div>

      <button
        type="button"
        disabled={isBusy(`next-${d.id}`) || q.waitingList.length === 0}
        onClick={() => act(`next-${d.id}`, "/api/staff/next", { dept: d.id })}
        className="mt-4 inline-flex h-14 w-full items-center justify-center gap-2 rounded-md bg-accent px-6 text-lg font-semibold text-white hover:bg-accent-strong disabled:opacity-50"
      >
        <NextIcon />
        {t("callNext")}
      </button>

      <h3 className="mt-6 text-base font-semibold text-ink">
        {t("waitingList")} <span className="tabular text-muted">({q.waitingList.length})</span>
      </h3>
      {q.waitingList.length === 0 ? (
        <p className="mt-2 text-base text-muted">{t("nobody")}</p>
      ) : (
        <ol className="mt-2 divide-y divide-line">
          {q.waitingList.map((row) => (
            <li key={row.code} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2">
              <span className="tabular w-16 text-lg font-bold text-ink">{row.code}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-medium text-ink">
                  {row.forName ? `${row.forName} (${row.name})` : row.name}
                </span>
                <span className="block text-sm text-muted">
                  {formatTime(row.slotStart, lang)}, {row.source}, ...{row.phoneLast4}
                </span>
              </span>
              {row.priority ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-accent px-2 py-1 text-sm font-semibold text-accent-strong">
                  <StarIcon className="size-4" />
                  {t("priority")}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={isBusy(`pri-${row.code}`)}
                  onClick={() => act(`pri-${row.code}`, "/api/staff/priority", { code: row.code })}
                  className={`${small} border-accent text-accent-strong hover:bg-accent-soft`}
                >
                  <StarIcon />
                  {t("priority")}
                </button>
              )}
              <button
                type="button"
                disabled={isBusy(`skip-${row.code}`)}
                onClick={() => act(`skip-${row.code}`, "/api/staff/skip", { code: row.code })}
                className={`${small} border-ink text-ink hover:bg-paper`}
              >
                <SkipIcon />
                {t("skip")}
              </button>
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}
