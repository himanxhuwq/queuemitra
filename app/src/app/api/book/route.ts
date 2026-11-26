import { bookInputSchema } from "@/lib/contracts";
import { handleError, json, rateLimit, readBody } from "@/server/http";
import { bookToken } from "@/server/store";

export async function POST(request: Request): Promise<Response> {
  try {
    rateLimit(request, "book");
    const input = await readBody(request, bookInputSchema);
    const token = bookToken({
      name: input.name,
      phone: input.phone,
      deptId: input.dept,
      slotStart: input.slotStart,
      forName: input.forName,
      source: "form",
    });
    return json({ token });
  } catch (error) {
    return handleError(error, "book");
  }
}
