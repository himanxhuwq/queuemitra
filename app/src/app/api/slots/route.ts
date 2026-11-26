import { connection } from "next/server";
import { slotsQuerySchema } from "@/lib/contracts";
import { handleError, json, parse, rateLimit } from "@/server/http";
import { getSlots } from "@/server/store";

export async function GET(request: Request): Promise<Response> {
  await connection(); // always live, never prerendered
  try {
    rateLimit(request, "read");
    const params = new URL(request.url).searchParams;
    const query = parse(slotsQuerySchema, { dept: params.get("dept") ?? "", date: params.get("date") ?? "" });
    return json({ slots: getSlots(query.dept, query.date) });
  } catch (error) {
    return handleError(error, "slots");
  }
}
