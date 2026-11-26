// Assistant counters for the staff dashboard, in memory, reset at midnight India time.
import type { StaffStatsResponse } from "@/lib/contracts";
import { istDate } from "@/server/store";

type GeminiStats = StaffStatsResponse["gemini"];
type Counter = keyof GeminiStats;

const globalStats = globalThis as unknown as { __queueMitraAgentStats?: { day: string; counts: GeminiStats } };

function emptyCounts(): GeminiStats {
  return { messagesToday: 0, toolCallsToday: 0, bookingsViaAgent: 0, emergencyRedirects: 0, fallbackReplies: 0 };
}

function current(now: number): GeminiStats {
  const day = istDate(now);
  if (globalStats.__queueMitraAgentStats?.day !== day) {
    globalStats.__queueMitraAgentStats = { day, counts: emptyCounts() };
  }
  return globalStats.__queueMitraAgentStats.counts;
}

export function countAgent(counter: Counter, now: number = Date.now()): void {
  current(now)[counter] += 1;
}

export function agentStats(now: number = Date.now()): GeminiStats {
  return { ...current(now) };
}

export function resetAgentStats(): void {
  globalStats.__queueMitraAgentStats = undefined;
}
