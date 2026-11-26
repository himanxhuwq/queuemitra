import { NextResponse } from "next/server";
import { staffLoginSchema } from "@/lib/contracts";
import { handleError, rateLimit, readBody } from "@/server/http";
import { attemptPin, cookieOptions, createSession, SESSION_SECONDS, STAFF_COOKIE } from "@/server/staff-session";
import { QueueError } from "@/server/store";

export async function POST(request: Request): Promise<Response> {
  try {
    rateLimit(request, "staffLogin");
    const input = await readBody(request, staffLoginSchema);
    const attempt = attemptPin(input.pin);
    if (attempt === "locked") throw new QueueError(429, "Staff login is locked for a few minutes after too many wrong PINs.");
    if (attempt === "wrong") throw new QueueError(401, "That PIN is not right.");
    const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set(STAFF_COOKIE, createSession(), cookieOptions(request, SESSION_SECONDS));
    return response;
  } catch (error) {
    return handleError(error, "staff-login");
  }
}
