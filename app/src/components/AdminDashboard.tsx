"use client";

import Link from "next/link";
import { useState } from "react";
import type { StaffOverviewResponse, StaffSignedOutResponse, StaffStatsResponse, StaffTokenRow } from "@/lib/contracts";
import { postJSON } from "./api";
import { usePoll } from "./usePoll";

const timeFmt = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

function ManageTokens({ onChange }: { onChange: () => void }) {
  const overview = usePoll<StaffOverviewResponse | StaffSignedOutResponse>("/api/staff/overview", 5000);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const data = overview.data && overview.data.signedIn ? overview.data : null;
  if (!data) return null;

  async function act(path: string, body: Record<string, string>, label: string) {
    setBusy(label);
    const res = await postJSON(path, body);
    setBusy(null);
    setMsg(res.ok ? `${label}: done` : `${label}: failed, try again`);
    overview.refresh();
    onChange();
  }

  const btn =
    "qm-transition inline-flex min-h-tap items-center rounded-md border-2 px-3 text-base font-semibold disabled:opacity-50";

  return (
    <section aria-labelledby="manage" className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="manage" className="font-display text-2xl font-bold text-ink">
          Manage tokens and slot requests
        </h2>
        <p role="status" className="text-base text-muted">{msg ?? "Every booking from the form, Gemini or reception appears here."}</p>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {data.departments.map((q) => {
          const rows: Array<StaffTokenRow & { serving?: boolean }> = [
            ...(q.nowServing ? [{ ...q.nowServing, serving: true }] : []),
            ...q.waitingList,
          ];
          return (
            <div key={q.dept.id} className="rounded-ticket border border-line bg-surface p-5">
              <div className="flex items-center justify-between gap-4">
                <p className="font-display text-xl font-bold text-ink">{q.dept.name}</p>
                <button
                  type="button"
                  disabled={busy !== null || q.waitingList.length === 0}
                  onClick={() => act("/api/staff/next", { dept: q.dept.id }, `${q.dept.name} call next`)}
                  className={`${btn} border-accent bg-accent text-white hover:bg-accent-strong`}
                >
                  Call next
                </button>
              </div>
              {rows.length === 0 ? (
                <p className="mt-4 text-base text-muted">No tokens waiting.</p>
              ) : (
                <ul className="mt-4 divide-y divide-line">
                  {rows.slice(0, 8).map((r) => (
                    <li key={r.code} className="flex flex-wrap items-center gap-3 py-3">
                      <span
                        className={`tabular rounded-md px-2 py-1 font-display text-lg font-bold ${
                          r.serving ? "bg-signal text-ink" : "bg-accent-soft text-ink"
                        }`}
                      >
                        {r.code}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-base font-semibold text-ink">
                          {r.forName ? `${r.forName} (by ${r.name})` : r.name}
                          {r.priority ? <span className="ml-2 rounded-full bg-danger-soft px-2 text-sm font-semibold text-danger">Priority</span> : null}
                        </span>
                        <span className="block text-sm text-muted">
                          {r.serving ? "Being seen now" : timeFmt(r.slotStart)} · {r.source === "agent" ? "Gemini" : r.source === "walkin" ? "Walk-in" : "Form"} · ••{r.phoneLast4}
                        </span>
                      </span>
                      <span className="flex gap-2">
                        <button type="button" disabled={busy !== null} onClick={() => act("/api/staff/done", { code: r.code }, `${r.code} done`)} className={`${btn} border-success text-success hover:bg-success-soft`}>
                          Done
                        </button>
                        <button type="button" disabled={busy !== null} onClick={() => act("/api/staff/skip", { code: r.code }, `${r.code} no-show`)} className={`${btn} border-line-strong text-ink hover:bg-paper`}>
                          No-show
                        </button>
                        {!r.serving ? (
                          <button type="button" disabled={busy !== null} onClick={() => act("/api/staff/priority", { code: r.code }, `${r.code} priority`)} className={`${btn} border-danger text-danger hover:bg-danger-soft`}>
                            {r.priority ? "Unprioritise" : "Priority"}
                          </button>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Stat({ label, value, unit, note }: { label: string; value: number | string; unit?: string; note?: string }) {
  return (
    <div className="border-t-2 border-ink pt-3">
      <p className="text-base font-semibold text-muted">{label}</p>
      <p className="tabular mt-1 font-display text-5xl font-bold leading-none text-ink">
        {value}
        {unit ? <span className="ml-1 text-xl font-semibold text-muted">{unit}</span> : null}
      </p>
      {note ? <p className="mt-2 text-base text-muted">{note}</p> : null}
    </div>
  );
}

function GeminiStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-board-muted/30 p-4">
      <p className="tabular font-display text-5xl font-bold leading-none text-signal">{value}</p>
      <p className="mt-2 text-base text-board-muted">{label}</p>
    </div>
  );
}

export function AdminDashboard() {
  const poll = usePoll<StaffStatsResponse>("/api/staff/stats", 5000);
  const s = poll.data;

  if (poll.status === 401) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16">
        <h1 className="font-display text-3xl font-bold text-ink">Admin dashboard</h1>
        <p className="mt-4 text-body text-muted">Sign in at the staff desk with your PIN first. You stay signed in here.</p>
        <Link
          href="/staff"
          className="mt-6 inline-flex h-tap-lg items-center rounded-md bg-accent px-6 text-lg font-semibold text-white hover:bg-accent-strong"
        >
          Go to staff sign-in
        </Link>
      </main>
    );
  }

  if (!s) {
    return (
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 lg:px-8" aria-busy="true">
        <h1 className="font-display text-3xl font-bold text-ink">Admin dashboard</h1>
        <div className="mt-8 grid gap-6 md:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="qm-skeleton h-28" />
          ))}
        </div>
      </main>
    );
  }

  const totalBookings = s.bookingsBySource.agent + s.bookingsBySource.form + s.bookingsBySource.walkin;
  const maxDept = Math.max(1, ...s.perDept.map((d) => d.waiting + d.served));
  const share = (n: number) => (totalBookings ? Math.round((n / totalBookings) * 100) : 0);
  const updated = new Date(s.updatedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

  return (
    <main className="w-full flex-1">
      <div className="mx-auto w-full max-w-7xl px-4 py-10 lg:px-8 lg:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-3xl font-bold text-ink md:text-4xl">Today at Sample City Hospital</h1>
          <p className="text-base text-muted">
            Live, updated {updated}.{" "}
            <Link href="/staff" className="font-semibold text-accent-strong underline underline-offset-4">
              Open the staff desk
            </Link>
          </p>
        </div>

        <ManageTokens onChange={() => poll.refresh()} />

        <section aria-label="Queue today" className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
          <Stat label="Tokens today" value={s.tokensToday} />
          <Stat label="Waiting now" value={s.waitingNow} />
          <Stat label="Seen" value={s.servedToday} />
          <Stat label="No-shows" value={s.skippedToday} />
          <Stat label="Average wait" value={s.avgWaitMin} unit="min" />
        </section>

        <section
          aria-labelledby="gemini-usage"
          data-surface="dark"
          className="mt-12 rounded-ticket bg-board p-6 text-board-text lg:p-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="gemini-usage" className="font-display text-2xl font-bold text-board-text">
              Gemini assistant today
            </h2>
            <p className="text-base text-board-muted">Every booking the assistant makes goes through these tool calls.</p>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <GeminiStat label="Messages answered" value={s.gemini.messagesToday} />
            <GeminiStat label="Tool calls made" value={s.gemini.toolCallsToday} />
            <GeminiStat label="Tokens booked by Gemini" value={s.gemini.bookingsViaAgent} />
            <GeminiStat label="Emergencies sent to 112" value={s.gemini.emergencyRedirects} />
            <GeminiStat label="Fallback replies" value={s.gemini.fallbackReplies} />
          </div>
          <div className="mt-8">
            <p className="text-base font-semibold text-board-text">How patients booked</p>
            <div className="mt-3 flex h-4 w-full overflow-hidden rounded-full bg-board-muted/20" aria-hidden="true">
              <span className="bg-signal" style={{ width: `${share(s.bookingsBySource.agent)}%` }} />
              <span className="bg-board-text" style={{ width: `${share(s.bookingsBySource.form)}%` }} />
              <span className="bg-board-muted" style={{ width: `${share(s.bookingsBySource.walkin)}%` }} />
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-base text-board-muted">
              <li>
                <span className="mr-2 inline-block size-3 rounded-full bg-signal" />
                Gemini assistant {s.bookingsBySource.agent}
              </li>
              <li>
                <span className="mr-2 inline-block size-3 rounded-full bg-board-text" />
                Form {s.bookingsBySource.form}
              </li>
              <li>
                <span className="mr-2 inline-block size-3 rounded-full bg-board-muted" />
                Walk-in at reception {s.bookingsBySource.walkin}
              </li>
            </ul>
          </div>
        </section>

        <section aria-labelledby="by-dept" className="mt-12">
          <h2 id="by-dept" className="font-display text-2xl font-bold text-ink">
            By department
          </h2>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left">
              <thead>
                <tr className="border-b-2 border-ink text-base text-muted">
                  <th scope="col" className="py-2 pr-4 font-semibold">Department</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Waiting and seen</th>
                  <th scope="col" className="tabular py-2 pr-4 text-right font-semibold">Waiting</th>
                  <th scope="col" className="tabular py-2 pr-4 text-right font-semibold">Seen</th>
                  <th scope="col" className="tabular py-2 pr-4 text-right font-semibold">Min per patient</th>
                  <th scope="col" className="py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {s.perDept.map((d) => (
                  <tr key={d.dept} className="border-b border-line">
                    <th scope="row" className="py-3 pr-4 text-body font-semibold text-ink">{d.name}</th>
                    <td className="w-2/5 py-3 pr-4">
                      <div className="flex h-3 w-full overflow-hidden rounded-full bg-line" aria-hidden="true">
                        <span className="bg-signal" style={{ width: `${(d.waiting / maxDept) * 100}%` }} />
                        <span className="bg-accent" style={{ width: `${(d.served / maxDept) * 100}%` }} />
                      </div>
                    </td>
                    <td className="tabular py-3 pr-4 text-right text-body text-ink">{d.waiting}</td>
                    <td className="tabular py-3 pr-4 text-right text-body text-ink">{d.served}</td>
                    <td className="tabular py-3 pr-4 text-right text-body text-ink">{d.avgMinutes}</td>
                    <td className="py-3 text-base">
                      {d.paused ? (
                        <span className="rounded-full bg-signal-soft px-3 py-1 font-semibold text-ink">Paused</span>
                      ) : (
                        <span className="rounded-full bg-success-soft px-3 py-1 font-semibold text-ink">Open</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-base text-muted">
            <span className="mr-2 inline-block size-3 rounded-full bg-signal" />
            Waiting
            <span className="ml-6 mr-2 inline-block size-3 rounded-full bg-accent" />
            Seen
          </p>
        </section>
      </div>
    </main>
  );
}
