import { connection } from "next/server";
import type { MyTokensResponse } from "@/lib/contracts";
import { currentUser } from "@/server/auth";
import { errorResponse, handleError, json, rateLimit } from "@/server/http";
import { tokensForUser } from "@/server/store";

export async function GET(request: Request): Promise<Response> {
  await connection(); // always live, never prerendered
  try {
    rateLimit(request, "read");
    const user = currentUser(request);
    if (!user) return errorResponse(401, "Please sign in to see your tokens.");
    if (user.role !== "patient") return errorResponse(403, "Only patient accounts have tokens.");
    const body: MyTokensResponse = { tokens: tokensForUser(user.id) };
    return json(body);
  } catch (error) {
    return handleError(error, "me-tokens");
  }
}
