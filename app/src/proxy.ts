import { type NextRequest, NextResponse } from "next/server";
import { DEVICE_COOKIE, isDeviceId, newDeviceId } from "@/server/device";

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

// Gives each browser an anonymous device id on its first visit, so visitors sharing one laptop
// server (and so one address) get their own rate-limit count. See clientIp in src/server/http.ts.
export function proxy(request: NextRequest): NextResponse {
  const response = NextResponse.next();
  if (!isDeviceId(request.cookies.get(DEVICE_COOKIE)?.value)) {
    response.cookies.set(DEVICE_COOKIE, newDeviceId(), {
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      path: "/",
      maxAge: ONE_YEAR_SECONDS,
    });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
