import { NextResponse } from "next/server";
import { logout, SESSION_COOKIE, sessionCookieOptions } from "@/server/auth";

export async function POST(request: Request): Promise<Response> {
  logout(request);
  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(request, 0));
  return response;
}
