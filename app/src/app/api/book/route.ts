import { bookInputSchema } from "@/lib/contracts";
import { patientId } from "@/server/auth";
import { clientIp, globalRateLimit, handleError, json, rateLimit, readBody } from "@/server/http";
import { requireVerifiedPhone } from "@/server/otp";
import { bookToken } from "@/server/store";

export async function POST(request: Request): Promise<Response> {
  try {
    rateLimit(request, "book");
    globalRateLimit("bookGlobal");
    const input = await readBody(request, bookInputSchema);
    requireVerifiedPhone(clientIp(request), (input.phone ?? input.email)!);
    const token = bookToken({
      name: input.name,
      phone: input.phone ?? "",
      email: input.phone ? undefined : input.email,
      deptId: input.dept,
      slotStart: input.slotStart,
      forName: input.forName,
      source: "form",
      userId: patientId(request),
    });
    return json({ token });
  } catch (error) {
    return handleError(error, "book");
  }
}
