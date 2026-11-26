// One-time codes that prove a visitor owns the mobile number before a booking or cancel.
// In memory, like the rest of the store. A code lives 5 minutes and allows 5 tries; a verified
// number stays verified for 15 minutes for the same visitor (device cookie or IP key).
//
// Delivery: with SMS_WEBHOOK_URL set, the code is POSTed there ({ phone, message }) for an SMS
// gateway (MSG91, Twilio, an n8n flow...). Without it the app runs in DEMO mode: no SMS is sent
// and the code is returned to the page, clearly labelled, so the flow can be shown end to end.
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { QueueError } from "./store";

const CODE_TTL_MS = 5 * 60 * 1000;
const VERIFIED_TTL_MS = 15 * 60 * 1000;
const RESEND_AFTER_MS = 30 * 1000;
const MAX_TRIES = 5;
const MAX_ENTRIES = 20_000;

type Pending = { hash: Buffer; expires: number; tries: number; sentAt: number };
type State = { pending: Map<string, Pending>; verified: Map<string, number> };

const g = globalThis as unknown as { __queueMitraOtp?: State };
function state(): State {
  if (!g.__queueMitraOtp) g.__queueMitraOtp = { pending: new Map(), verified: new Map() };
  return g.__queueMitraOtp;
}

const hash = (code: string) => createHash("sha256").update(code).digest();
const id = (visitor: string, phone: string) => `${visitor}|${phone}`;

function prune(map: Map<string, unknown>) {
  if (map.size < MAX_ENTRIES) return;
  const first = map.keys().next().value;
  if (first !== undefined) map.delete(first);
}

export type OtpChannel = "sms" | "email";

export function otpDemoMode(channel: OtpChannel = "sms"): boolean {
  return channel === "email" ? !process.env.RESEND_API_KEY : !process.env.SMS_WEBHOOK_URL;
}

/** Sends the code by email through Resend (RESEND_API_KEY + EMAIL_FROM). */
export async function deliverEmailOtp(email: string, code: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return true;
  const from = process.env.EMAIL_FROM || "QueueMitra <onboarding@resend.dev>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from,
      to: [email],
      subject: `${code} is your QueueMitra code`,
      text: `${code} is your QueueMitra booking code. It expires in 5 minutes. If you did not ask for it, you can ignore this email.`,
    }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  return Boolean(res && res.ok);
}

/** Creates a code for this visitor and number (no delivery). Throws 429 inside the resend wait. */
export function issueOtp(visitor: string, phone: string, now = Date.now()): string {
  const { pending } = state();
  const key = id(visitor, phone);
  const prev = pending.get(key);
  if (prev && now - prev.sentAt < RESEND_AFTER_MS) {
    throw new QueueError(429, "Please wait 30 seconds before asking for a new code.");
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  prune(pending);
  pending.set(key, { hash: hash(code), expires: now + CODE_TTL_MS, tries: 0, sentAt: now });
  return code;
}

/** Sends the code to the SMS webhook. Returns false when it could not be delivered. */
export async function deliverOtp(phone: string, code: string): Promise<boolean> {
  const url = process.env.SMS_WEBHOOK_URL;
  if (!url) return true;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ phone, message: `${code} is your QueueMitra code. It expires in 5 minutes.` }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  return Boolean(res && res.ok);
}

/** Creates and delivers a code. Returns the code only in demo mode. */
export async function sendOtp(
  visitor: string,
  phone: string,
  now = Date.now(),
  via: { channel: OtpChannel; email?: string } = { channel: "sms" },
): Promise<{ demoCode?: string }> {
  const code = issueOtp(visitor, phone, now);
  if (otpDemoMode(via.channel)) return { demoCode: code };
  const ok = via.channel === "email" && via.email ? await deliverEmailOtp(via.email, code) : await deliverOtp(phone, code);
  if (!ok) {
    state().pending.delete(id(visitor, phone));
    throw new QueueError(502, "We could not send the code. Please try again or ask at reception.");
  }
  return {};
}

/** Checks a code. On success the number is verified for this visitor for 15 minutes. */
export function verifyOtp(visitor: string, phone: string, code: string, now = Date.now()): void {
  const { pending, verified } = state();
  const key = id(visitor, phone);
  if (isPhoneVerified(visitor, phone, now) && !pending.has(key)) return; // already verified (the assistant may re-check)
  const entry = pending.get(key);
  if (!entry || entry.expires < now) {
    pending.delete(key);
    throw new QueueError(400, "This code has expired. Please ask for a new one.");
  }
  entry.tries += 1;
  const given = hash(code.trim());
  if (!timingSafeEqual(given, entry.hash)) {
    if (entry.tries >= MAX_TRIES) pending.delete(key);
    throw new QueueError(400, entry.tries >= MAX_TRIES ? "Too many wrong codes. Please ask for a new one." : "That code is not right. Please check and try again.");
  }
  pending.delete(key);
  prune(verified);
  verified.set(key, now + VERIFIED_TTL_MS);
}

export function isPhoneVerified(visitor: string, phone: string, now = Date.now()): boolean {
  const until = state().verified.get(id(visitor, phone));
  return until !== undefined && until > now;
}

/** Throws 403 unless this visitor verified this number. */
export function requireVerifiedPhone(visitor: string, phone: string): void {
  if (!isPhoneVerified(visitor, phone)) {
    throw new QueueError(403, "Please verify your mobile number with the code first.");
  }
}

export function resetOtp(): void {
  g.__queueMitraOtp = undefined;
}
