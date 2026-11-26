import { NextResponse } from "next/server";
import { cookieOptions, endSession, sessionIdFrom, STAFF_COOKIE } from "@/server/staff-session";

export async function POST(request: Request): Promise<Response> {
  endSession(sessionIdFrom(request));
  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(STAFF_COOKIE, "", cookieOptions(request, 0));
  return response;
}
