import { staffDeptSchema } from "@/lib/contracts";
import { handleError, json, rateLimit, readBody } from "@/server/http";
import { requireStaff } from "@/server/staff-session";
import { callNext } from "@/server/store";

export async function POST(request: Request): Promise<Response> {
  try {
    requireStaff(request);
    rateLimit(request, "staff");
    const input = await readBody(request, staffDeptSchema);
    return json({ ok: true, nowServing: callNext(input.dept) });
  } catch (error) {
    return handleError(error, "staff-next");
  }
}
