import { NextResponse } from "next/server";
import { type AuthResponse, signupInputSchema } from "@/lib/contracts";
import { AUTH_SESSION_SECONDS, SESSION_COOKIE, sessionCookieOptions, signup } from "@/server/auth";
import { globalRateLimit, handleError, rateLimit, readBody } from "@/server/http";

// Sign-up only ever creates patients; no role is read from the request.
export async function POST(request: Request): Promise<Response> {
  try {
    rateLimit(request, "signup");
    globalRateLimit("signupGlobal");
    const input = await readBody(request, signupInputSchema);
    const { user, sessionId } = await signup(input);
    const body: AuthResponse = { ok: true, user };
    const response = NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set(SESSION_COOKIE, sessionId, sessionCookieOptions(request, AUTH_SESSION_SECONDS));
    return response;
  } catch (error) {
    return handleError(error, "auth-signup");
  }
}
