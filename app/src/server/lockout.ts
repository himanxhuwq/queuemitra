// Global lockouts across ALL visitors (per-visitor limits alone can be dodged).
type Guard = { failedAt: number[]; lockedUntil: number };

const WINDOW_MS = 5 * 60 * 1000;
const LOCKOUT_MS = 5 * 60 * 1000;
const globalGuards = globalThis as unknown as { __queueMitraLockouts?: Map<string, Guard> };

function guard(name: string): Guard {
  if (!globalGuards.__queueMitraLockouts) globalGuards.__queueMitraLockouts = new Map();
  let entry = globalGuards.__queueMitraLockouts.get(name);
  if (!entry) {
    entry = { failedAt: [], lockedUntil: 0 };
    globalGuards.__queueMitraLockouts.set(name, entry);
  }
  return entry;
}

export function isLocked(name: string, now: number = Date.now()): boolean {
  return now < guard(name).lockedUntil;
}

/** Records a failure; `maxFailures` in 5 minutes locks `name` for 5 minutes. */
export function recordFailure(name: string, maxFailures: number, now: number = Date.now()): void {
  const entry = guard(name);
  entry.failedAt = entry.failedAt.filter((at) => now - at < WINDOW_MS);
  entry.failedAt.push(now);
  if (entry.failedAt.length >= maxFailures) {
    entry.lockedUntil = now + LOCKOUT_MS;
    entry.failedAt = [];
  }
}

export function resetLockouts(): void {
  globalGuards.__queueMitraLockouts = undefined;
}
