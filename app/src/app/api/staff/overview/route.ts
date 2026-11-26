import { connection } from "next/server";
import type { StaffSignedOutResponse } from "@/lib/contracts";
import { handleError, json, rateLimit } from "@/server/http";
import { isValidSession, sessionIdFrom } from "@/server/staff-session";
import { staffOverview } from "@/server/store";

// Answers 200 { signedIn: false } without a session, so the signed-out staff page logs no error.
// It shows no names or queues in that case; every staff action still answers 401.
export async function GET(request: Request): Promise<Response> {
  await connection(); // always live, never prerendered
  try {
    rateLimit(request, "staff");
    if (!isValidSession(sessionIdFrom(request))) {
      const signedOut: StaffSignedOutResponse = { signedIn: false };
      return json(signedOut);
    }
    return json(staffOverview());
  } catch (error) {
    return handleError(error, "staff-overview");
  }
}
