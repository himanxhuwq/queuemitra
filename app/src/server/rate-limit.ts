// Per-IP token bucket, in memory. Fine for one server instance; several instances would each
// keep their own buckets (use a shared store such as Redis if this ever scales out).
type Bucket = { tokens: number; updatedAt: number };

const MAX_BUCKETS = 10_000;
const globalBuckets = globalThis as unknown as { __queueMitraBuckets?: Map<string, Bucket> };

function buckets(): Map<string, Bucket> {
  if (!globalBuckets.__queueMitraBuckets) globalBuckets.__queueMitraBuckets = new Map();
  return globalBuckets.__queueMitraBuckets;
}

export const LIMITS = {
  agent: 8,
  agentGlobal: 12, // all visitors together, so one person can't use up the free Gemini quota
  book: 10,
  bookGlobal: 60, // all visitors together
  cancel: 10,
  cancelGlobal: 60, // all visitors together
  otp: 6,
  otpGlobal: 60, // all visitors together (each send may cost an SMS)
  tts: 20,
  ttsGlobal: 40, // all visitors together (each reply read aloud costs ElevenLabs characters)
  staffLogin: 5,
  login: 5,
  signup: 5,
  signupGlobal: 30, // all visitors together
  staff: 120,
  read: 300,
} as const;

export type LimitName = keyof typeof LIMITS;

/** Takes one token from `name:key`. Returns false when the caller is over `perMinute`. */
export function takeToken(name: LimitName, key: string, now: number = Date.now()): boolean {
  const perMinute = LIMITS[name];
  const map = buckets();
  const id = `${name}:${key}`;
  const bucket = map.get(id) ?? { tokens: perMinute, updatedAt: now };

  const refill = ((now - bucket.updatedAt) / 60_000) * perMinute;
  bucket.tokens = Math.min(perMinute, bucket.tokens + refill);
  bucket.updatedAt = now;

  if (map.size >= MAX_BUCKETS && !map.has(id)) {
    const oldest = map.keys().next().value; // Maps keep insertion order
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(id, bucket);

  if (bucket.tokens < 1) return false;
  bucket.tokens -= 1;
  return true;
}

export function resetRateLimits(): void {
  buckets().clear();
}
