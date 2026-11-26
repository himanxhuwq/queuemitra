"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getJSON } from "./api";

export type PollState<T> = {
  data: T | null;
  error: string | null;
  status: number | null;
  loading: boolean;
  updatedAt: number | null;
};

/**
 * Fetches `url` now and then every `intervalMs` (default 3 s, the live-refresh rate in the brief).
 * Keeps the last good data on a failed refresh so the screen never blanks out.
 * `refresh()` fetches immediately (used after staff actions).
 */
export function usePoll<T>(url: string | null, intervalMs = 3000) {
  const [state, setState] = useState<PollState<T>>({
    data: null,
    error: null,
    status: null,
    loading: true,
    updatedAt: null,
  });
  const tickRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    if (!url) return;
    let alive = true;
    let seq = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tick = async () => {
      clearTimeout(timer);
      const mine = ++seq;
      const res = await getJSON<T>(url);
      if (!alive || mine !== seq) return;
      if (res.ok) {
        setState({ data: res.data, error: null, status: res.status, loading: false, updatedAt: Date.now() });
      } else {
        setState((prev) => ({ ...prev, error: res.error, status: res.status, loading: false }));
        // Signed out or not found: stop polling until refresh() is called, so the console stays quiet.
        if (res.status === 401 || res.status === 404) return;
      }
      timer = setTimeout(tick, intervalMs);
    };

    tickRef.current = tick;
    void tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [url, intervalMs]);

  const refresh = useCallback(() => tickRef.current(), []);
  return { ...state, refresh };
}
