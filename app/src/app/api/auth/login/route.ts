import { NextResponse } from "next/server";
import { type AuthResponse, loginInputSchema } from "@/lib/contracts";
import { AUTH_SESSION_SECONDS, login, SESSION_COOKIE, sessionCookieOptions } from "@/server/auth";
import { handleError, rateLimit, readBody } from "@/server/http";

export async function POST(request: Request): Promise<Response> {
  try {
    rateLimit(request, "login");
    const input = await readBody(request, loginInputSchema);
    const { user, sessionId } = await login(input);
    const body: AuthResponse = { ok: true, user };
    const response = NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set(SESSION_COOKIE, sessionId, sessionCookieOptions(request, AUTH_SESSION_SECONDS));
    return response;
  } catch (error) {
    return handleError(error, "auth-login");
  }
}
