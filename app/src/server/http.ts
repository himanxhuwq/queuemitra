// Small helpers every route handler uses: JSON body with a size cap, errors, rate limits.
import type { z } from "zod";
import { DEVICE_COOKIE, isDeviceId, readCookie } from "@/server/device";
import { LimitName, takeToken } from "@/server/rate-limit";
import { QueueError } from "@/server/store";

export const MAX_BODY_BYTES = 16 * 1024;

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function errorResponse(status: number, message: string): Response {
  return json({ error: message }, status);
}

/**
 * Per-visitor rate-limit key. On Vercel: the IP from x-forwarded-for (the platform sets it).
 * Elsewhere that header could be faked, so: the anonymous device-id cookie, or one shared key
 * ("direct") for requests without it. The global caps still apply to everyone.
 */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (process.env.VERCEL && forwarded) return forwarded.split(",")[0].trim().slice(0, 64);
  const deviceId = readCookie(request, DEVICE_COOKIE);
  return isDeviceId(deviceId) ? `device:${deviceId}` : "direct";
}

const TOO_MANY = "Too many requests. Please wait a minute and try again.";

/** Throws a 429 QueueError when this visitor is over the limit. */
export function rateLimit(request: Request, name: LimitName): void {
  if (!takeToken(name, clientIp(request))) throw new QueueError(429, TOO_MANY);
}

/** Throws a 429 QueueError when all visitors together are over the limit. */
export function globalRateLimit(name: LimitName): void {
  if (!takeToken(name, "all")) throw new QueueError(429, TOO_MANY);
}

/**
 * Reads a JSON body (max 16 KB) and validates it. Requiring application/json also means a
 * cross-site form can't post here without a CORS preflight, which we never allow.
 */
export async function readBody<T extends z.ZodType>(request: Request, schema: T): Promise<z.output<T>> {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    throw new QueueError(415, "Please send JSON.");
  }
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) throw new QueueError(413, "That request is too large.");

  const text = await readLimitedText(request);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new QueueError(400, "That request couldn't be read.");
  }
  return parse(schema, raw);
}

export function parse<T extends z.ZodType>(schema: T, raw: unknown): z.output<T> {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new QueueError(400, first?.message && first.code !== "invalid_type" ? first.message : "Some details are missing or not valid.");
  }
  return result.data;
}

async function readLimitedText(request: Request): Promise<string> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new QueueError(413, "That request is too large.");
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/** Turns known errors into their status and message; anything else is logged with a reference id. */
export function handleError(error: unknown, where: string): Response {
  if (error instanceof QueueError) return errorResponse(error.status, error.message);
  const ref = crypto.randomUUID().slice(0, 8);
  const name = error instanceof Error ? error.name : "unknown";
  console.error(`[${where}] ref=${ref} ${name}`);
  return errorResponse(500, `Something went wrong on our side (ref ${ref}). Please try again or ask at reception.`);
}
