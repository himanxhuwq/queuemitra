import { staffCodeSchema } from "@/lib/contracts";
import { handleError, json, rateLimit, readBody } from "@/server/http";
import { requireStaff } from "@/server/staff-session";
import { togglePriority } from "@/server/store";

export async function POST(request: Request): Promise<Response> {
  try {
    requireStaff(request);
    rateLimit(request, "staff");
    const input = await readBody(request, staffCodeSchema);
    return json({ ok: true, priority: togglePriority(input.code) });
  } catch (error) {
    return handleError(error, "staff-priority");
  }
}
