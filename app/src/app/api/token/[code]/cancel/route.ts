import { cancelInputSchema, tokenCodeSchema } from "@/lib/contracts";
import { clientIp, globalRateLimit, handleError, json, parse, rateLimit, readBody } from "@/server/http";
import { requireVerifiedPhone } from "@/server/otp";
import { cancelToken } from "@/server/store";

export async function POST(request: Request, ctx: RouteContext<"/api/token/[code]/cancel">): Promise<Response> {
  try {
    rateLimit(request, "cancel");
    globalRateLimit("cancelGlobal");
    const { code } = await ctx.params;
    const tokenCode = parse(tokenCodeSchema, decodeURIComponent(code));
    const input = await readBody(request, cancelInputSchema);
    const contact = (input.phone ?? input.email)!;
    requireVerifiedPhone(clientIp(request), contact);
    cancelToken(tokenCode, contact);
    return json({ ok: true });
  } catch (error) {
    return handleError(error, "cancel");
  }
}
