// Accounts and sessions, in memory. Sign-up only ever creates patients; the one hospital admin
// comes from env (HOSPITAL_ADMIN_EMAIL / HOSPITAL_ADMIN_PASSWORD, demo defaults below).
import { randomBytes, randomUUID, scrypt, scryptSync, timingSafeEqual } from "node:crypto";
import type { AuthUser, UserRole } from "@/lib/contracts";
import { readCookie } from "@/server/device";
import { isLocked, recordFailure } from "@/server/lockout";
import { QueueError } from "@/server/store";

export const SESSION_COOKIE = "qm_session";
export const AUTH_SESSION_SECONDS = 8 * 60 * 60;
const MAX_WRONG_LOGINS = 30; // across everyone in 5 minutes, then a 5-minute lockout
const KEY_LENGTH = 64;

type User = { id: string; name: string; email: string; passwordHash: string; role: UserRole };
type AuthState = { users: User[]; sessions: Map<string, { userId: string; expires: number }> };

const globalAuth = globalThis as unknown as { __queueMitraAuth?: AuthState };

function hashSync(password: string): string {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(password, salt, KEY_LENGTH).toString("hex")}`;
}

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await scryptAsync(password, salt)).toString("hex")}`;
}

async function passwordMatches(password: string, stored: string): Promise<boolean> {
  const [saltHex, keyHex] = stored.split(":");
  const key = await scryptAsync(password, Buffer.from(saltHex, "hex"));
  return timingSafeEqual(key, Buffer.from(keyHex, "hex"));
}

function state(): AuthState {
  if (!globalAuth.__queueMitraAuth) {
    const email = (process.env.HOSPITAL_ADMIN_EMAIL || "admin@samplecity.hospital").trim().toLowerCase();
    const password = process.env.HOSPITAL_ADMIN_PASSWORD || "Admin@2026";
    globalAuth.__queueMitraAuth = {
      users: [{ id: randomUUID(), name: "Hospital Admin", email, passwordHash: hashSync(password), role: "hospital" }],
      sessions: new Map(),
    };
  }
  return globalAuth.__queueMitraAuth;
}

/** Tests only. */
export function resetAuth(): void {
  globalAuth.__queueMitraAuth = undefined;
}

// A real hash to compare against when the email is unknown, so both cases take the same time.
let dummyHash: string | undefined;

function publicUser(user: User): AuthUser {
  return { name: user.name, email: user.email, role: user.role };
}

function startSession(user: User, now: number): string {
  const id = randomBytes(32).toString("base64url");
  state().sessions.set(id, { userId: user.id, expires: now + AUTH_SESSION_SECONDS * 1000 });
  return id;
}

export async function signup(
  input: { name: string; email: string; password: string },
  now: number = Date.now(),
): Promise<{ user: AuthUser; sessionId: string }> {
  const users = state().users;
  if (users.some((u) => u.email === input.email)) {
    throw new QueueError(409, "We couldn't create that account. If you already have one, please sign in.");
  }
  const passwordHash = await hashPassword(input.password);
  if (users.some((u) => u.email === input.email)) {
    throw new QueueError(409, "We couldn't create that account. If you already have one, please sign in.");
  }
  const user: User = { id: randomUUID(), name: input.name, email: input.email, passwordHash, role: "patient" };
  users.push(user);
  return { user: publicUser(user), sessionId: startSession(user, now) };
}

export async function login(
  input: { email: string; password: string },
  now: number = Date.now(),
): Promise<{ user: AuthUser; sessionId: string }> {
  if (isLocked("login", now)) {
    throw new QueueError(429, "Sign-in is paused for a few minutes after too many wrong attempts.");
  }
  const user = state().users.find((u) => u.email === input.email);
  dummyHash ??= hashSync(randomBytes(12).toString("hex"));
  const ok = await passwordMatches(input.password, user?.passwordHash ?? dummyHash);
  if (!user || !ok) {
    recordFailure("login", MAX_WRONG_LOGINS, now);
    throw new QueueError(401, "That email and password don't match.");
  }
  return { user: publicUser(user), sessionId: startSession(user, now) };
}

export function logout(request: Request): void {
  const id = readCookie(request, SESSION_COOKIE);
  if (id) state().sessions.delete(id);
}

/** The signed-in user (with id) for this request, or null. */
export function currentUser(request: Request, now: number = Date.now()): (AuthUser & { id: string }) | null {
  const id = readCookie(request, SESSION_COOKIE);
  if (!id) return null;
  const session = state().sessions.get(id);
  if (!session) return null;
  if (session.expires <= now) {
    state().sessions.delete(id);
    return null;
  }
  const user = state().users.find((u) => u.id === session.userId);
  return user ? { id: user.id, ...publicUser(user) } : null;
}

/** The signed-in patient's user id, or undefined (hospital accounts don't own bookings). */
export function patientId(request: Request): string | undefined {
  const user = currentUser(request);
  return user?.role === "patient" ? user.id : undefined;
}

export function sessionCookieOptions(request: Request, maxAgeSeconds: number) {
  const https = new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  return { httpOnly: true, sameSite: "lax" as const, secure: https, path: "/", maxAge: maxAgeSeconds };
}
