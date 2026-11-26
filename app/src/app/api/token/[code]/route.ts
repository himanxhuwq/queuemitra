import { connection } from "next/server";
import { tokenCodeSchema } from "@/lib/contracts";
import { handleError, json, parse, rateLimit } from "@/server/http";
import { getTokenView } from "@/server/store";

export async function GET(request: Request, ctx: RouteContext<"/api/token/[code]">): Promise<Response> {
  await connection(); // always live, never prerendered
  try {
    rateLimit(request, "read");
    const { code } = await ctx.params;
    const token = getTokenView(parse(tokenCodeSchema, decodeURIComponent(code)));
    return json({ token });
  } catch (error) {
    return handleError(error, "token");
  }
}
