// Anonymous device id: a random value in an httpOnly cookie, set by src/proxy.ts on first visit.
// Used only as the per-visitor rate-limit key off Vercel; it identifies no one.
// The id is signed with a secret made when the server starts, so a script can't invent fresh ids
// to dodge the limits: unsigned or forged ids fall into the shared count.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const DEVICE_COOKIE = "qm_device";
const SIGNED_ID = /^([a-f0-9]{32})\.([A-Za-z0-9_-]{43})$/;

// On globalThis so the proxy and the route handlers share one secret within the server process.
const globalSecret = globalThis as unknown as { __queueMitraDeviceSecret?: Buffer };

function secret(): Buffer {
  if (!globalSecret.__queueMitraDeviceSecret) globalSecret.__queueMitraDeviceSecret = randomBytes(32);
  return globalSecret.__queueMitraDeviceSecret;
}

function sign(id: string): string {
  return createHmac("sha256", secret()).update(id).digest("base64url");
}

export function newDeviceId(): string {
  const id = randomBytes(16).toString("hex");
  return `${id}.${sign(id)}`;
}

/** True only for an id this server signed. */
export function isDeviceId(value: string | undefined): value is string {
  const match = value ? SIGNED_ID.exec(value) : null;
  if (!match) return false;
  return timingSafeEqual(Buffer.from(match[2]), Buffer.from(sign(match[1])));
}

export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return undefined;
}
