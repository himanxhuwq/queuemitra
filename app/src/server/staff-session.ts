// Staff PIN login. The session is a random id in an httpOnly, SameSite=Strict cookie,
// kept in server memory for 8 hours. Restarting the server logs everyone out.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { QueueError } from "@/server/store";

export const STAFF_COOKIE = "qm_staff";
const SESSION_MS = 8 * 60 * 60 * 1000;

const globalSessions = globalThis as unknown as { __queueMitraSessions?: Map<string, number> };

function sessions(): Map<string, number> {
  if (!globalSessions.__queueMitraSessions) globalSessions.__queueMitraSessions = new Map();
  return globalSessions.__queueMitraSessions;
}

function staffPin(): string {
  return process.env.STAFF_PIN || "4321"; // demo default, set STAFF_PIN in production
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

export function pinMatches(pin: string): boolean {
  return timingSafeEqual(digest(pin), digest(staffPin()));
}

export function createSession(now: number = Date.now()): string {
  const id = randomBytes(32).toString("base64url");
  sessions().set(id, now + SESSION_MS);
  return id;
}

export function endSession(id: string | undefined): void {
  if (id) sessions().delete(id);
}

export function isValidSession(id: string | undefined, now: number = Date.now()): boolean {
  if (!id) return false;
  const expires = sessions().get(id);
  if (!expires) return false;
  if (expires <= now) {
    sessions().delete(id);
    return false;
  }
  return true;
}

/** Secure only over https, so the demo also works on http://localhost in Safari. */
export function cookieOptions(request: Request, maxAgeSeconds: number) {
  const https = new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  return {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: https,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export const SESSION_SECONDS = SESSION_MS / 1000;

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return undefined;
}

export function sessionIdFrom(request: Request): string | undefined {
  return readCookie(request, STAFF_COOKIE);
}

/** Every staff route calls this first. */
export function requireStaff(request: Request): void {
  if (!isValidSession(sessionIdFrom(request))) {
    throw new QueueError(401, "Please log in with the staff PIN.");
  }
}
