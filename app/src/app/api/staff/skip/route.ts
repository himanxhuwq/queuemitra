import { staffCodeSchema } from "@/lib/contracts";
import { handleError, json, rateLimit, readBody } from "@/server/http";
import { requireStaff } from "@/server/staff-session";
import { skipToken } from "@/server/store";

export async function POST(request: Request): Promise<Response> {
  try {
    requireStaff(request);
    rateLimit(request, "staff");
    const input = await readBody(request, staffCodeSchema);
    skipToken(input.code);
    return json({ ok: true });
  } catch (error) {
    return handleError(error, "staff-skip");
  }
}
