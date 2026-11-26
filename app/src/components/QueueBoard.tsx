"use client";

import { useEffect, useState } from "react";
import type { Department, HospitalResponse, QueueResponse } from "@/lib/contracts";
import { deptLabel } from "@/lib/i18n";
import { getJSON } from "./api";
import { errorKey, formatTimeWithSeconds } from "./format";
import { useLang } from "./LanguageProvider";

type Row = { dept: Department; queue: QueueResponse | null };
type BoardState = {
  hospital: string;
  rows: Row[];
  error: number | null;
  loading: boolean;
  updatedAt: number | null;
};

/** Hall-screen view. Refreshes every 3 s (spec: within 10 s). Keeps the last good data on a failed refresh. */
export function QueueBoard() {
  const { t, lang } = useLang();
  const [state, setState] = useState<BoardState>({ hospital: "", rows: [], error: null, loading: true, updatedAt: null });

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      const h = await getJSON<HospitalResponse>("/api/hospital");
      if (!alive) return;
      if (!h.ok) {
        setState((prev) => ({ ...prev, error: h.status, loading: false }));
      } else {
        const queues = await Promise.all(
          h.data.departments.map((d) => getJSON<QueueResponse>(`/api/queue?dept=${encodeURIComponent(d.id)}`)),
        );
        if (!alive) return;
        const anyFailed = queues.find((q) => !q.ok);
        setState({
          hospital: h.data.name,
          rows: h.data.departments.map((dept, i) => {
            const q = queues[i];
            return { dept, queue: q.ok ? q.data : null };
          }),
          error: anyFailed && !anyFailed.ok ? anyFailed.status : null,
          loading: false,
          updatedAt: Date.now(),
        });
      }
      timer = setTimeout(tick, 3000);
    };
    void tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  return (
    <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-8 lg:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-base font-medium text-accent-strong">{state.hospital || " "}</p>
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">{t("boardTitle")}</h1>
        </div>
        <p className="flex items-center gap-2 text-base text-ink-2">
          <span aria-hidden="true" className="qm-pulse size-2 rounded-full bg-accent" />
          {state.updatedAt ? t("live", { time: formatTimeWithSeconds(state.updatedAt, lang) }) : t("boardSub")}
        </p>
      </div>

      {state.error !== null ? (
        <p role="status" className="mt-4 rounded-lg border border-warn-line bg-warn-soft px-4 py-2 text-base font-medium text-warn">
          {state.rows.length ? t("reconnecting") : t(errorKey(state.error))}
        </p>
      ) : null}

      {state.loading ? (
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label={t("loading")}>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="qm-skeleton h-64" />
          ))}
        </div>
      ) : (
        <ul className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {state.rows.map(({ dept, queue }) => {
            const paused = queue?.paused ?? dept.paused;
            const empty = queue ? !queue.nowServing && queue.next.length === 0 && queue.waiting === 0 : false;
            return (
              <li key={dept.id} className="flex flex-col rounded-xl border border-line bg-white p-6 shadow-panel">
                <h2 className="text-xl font-semibold tracking-tight text-ink">{deptLabel(lang, dept.prefix, dept.name)}</h2>
                <p className="text-sm text-ink-2">
                  {dept.doctor}, {dept.room}
                </p>
                {paused ? (
                  <p className="mt-4 rounded-lg border border-warn-line bg-warn-soft px-4 py-2 text-base font-semibold text-warn">
                    {t("pausedShort")}
                  </p>
                ) : null}
                <div className="mt-4">
                  <p className="text-sm font-medium text-ink-2">{t("nowServing")}</p>
                  <p className="tabular text-6xl font-bold tracking-tight text-accent-strong">{queue?.nowServing ?? "-"}</p>
                </div>
                <div className="mt-4">
                  <p className="text-sm font-medium text-ink-2">{t("nextUp")}</p>
                  {queue && queue.next.length > 0 ? (
                    <ol className="mt-1 flex flex-wrap gap-2">
                      {queue.next.slice(0, 3).map((c) => (
                        <li key={c} className="tabular rounded-lg bg-surface px-4 py-2 text-xl font-semibold text-ink">
                          {c}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-1 text-base text-ink-2">-</p>
                  )}
                </div>
                <p className="mt-auto pt-4 text-lg font-semibold text-ink">
                  {empty ? t("nobody") : queue ? t("waitingN", { n: queue.waiting }) : "-"}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
