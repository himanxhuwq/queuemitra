import { connection } from "next/server";
import { handleError, json, rateLimit } from "@/server/http";
import { requireStaff } from "@/server/staff-session";
import { staffOverview } from "@/server/store";

export async function GET(request: Request): Promise<Response> {
  await connection(); // always live, never prerendered
  try {
    requireStaff(request);
    rateLimit(request, "staff");
    return json(staffOverview());
  } catch (error) {
    return handleError(error, "staff-overview");
  }
}
