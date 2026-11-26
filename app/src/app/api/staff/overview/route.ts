import { handleError, json, rateLimit } from "@/server/http";
import { requireStaff } from "@/server/staff-session";
import { staffOverview } from "@/server/store";

export async function GET(request: Request): Promise<Response> {
  try {
    requireStaff(request);
    rateLimit(request, "staff");
    return json(staffOverview());
  } catch (error) {
    return handleError(error, "staff-overview");
  }
}
