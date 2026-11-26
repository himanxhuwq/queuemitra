import { connection } from "next/server";
import type { AuthMeResponse } from "@/lib/contracts";
import { currentUser } from "@/server/auth";
import { json } from "@/server/http";

// Always 200, so a signed-out visitor logs no console error.
export async function GET(request: Request): Promise<Response> {
  await connection(); // always live, never prerendered
  const user = currentUser(request);
  const body: AuthMeResponse = user
    ? { signedIn: true, user: { name: user.name, email: user.email, role: user.role } }
    : { signedIn: false };
  return json(body);
}
