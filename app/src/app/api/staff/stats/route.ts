import { connection } from "next/server";
import type { StaffStatsResponse } from "@/lib/contracts";
import { agentStats } from "@/server/agent-stats";
import { handleError, json, rateLimit } from "@/server/http";
import { requireStaff } from "@/server/staff-session";
import { queueStats } from "@/server/store";

export async function GET(request: Request): Promise<Response> {
  await connection(); // always live, never prerendered
  try {
    requireStaff(request);
    rateLimit(request, "staff");
    const stats: StaffStatsResponse = { ...queueStats(), gemini: agentStats() };
    return json(stats);
  } catch (error) {
    return handleError(error, "staff-stats");
  }
}
