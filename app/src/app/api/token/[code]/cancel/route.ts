import { cancelInputSchema, tokenCodeSchema } from "@/lib/contracts";
import { handleError, json, parse, rateLimit, readBody } from "@/server/http";
import { cancelToken } from "@/server/store";

export async function POST(request: Request, ctx: RouteContext<"/api/token/[code]/cancel">): Promise<Response> {
  try {
    rateLimit(request, "cancel");
    const { code } = await ctx.params;
    const tokenCode = parse(tokenCodeSchema, decodeURIComponent(code));
    const input = await readBody(request, cancelInputSchema);
    cancelToken(tokenCode, input.phone);
    return json({ ok: true });
  } catch (error) {
    return handleError(error, "cancel");
  }
}
