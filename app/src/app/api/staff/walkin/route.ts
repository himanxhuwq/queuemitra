import { staffWalkinSchema } from "@/lib/contracts";
import { handleError, json, rateLimit, readBody } from "@/server/http";
import { requireStaff } from "@/server/staff-session";
import { addWalkin } from "@/server/store";

export async function POST(request: Request): Promise<Response> {
  try {
    requireStaff(request);
    rateLimit(request, "staff");
    const input = await readBody(request, staffWalkinSchema);
    const token = addWalkin({ name: input.name, deptId: input.dept, priority: input.priority });
    return json({ token });
  } catch (error) {
    return handleError(error, "staff-walkin");
  }
}
