import { connection } from "next/server";
import { queueQuerySchema } from "@/lib/contracts";
import { handleError, json, parse, rateLimit } from "@/server/http";
import { getQueue } from "@/server/store";

export async function GET(request: Request): Promise<Response> {
  await connection(); // always live, never prerendered
  try {
    rateLimit(request, "read");
    const query = parse(queueQuerySchema, { dept: new URL(request.url).searchParams.get("dept") ?? "" });
    return json(getQueue(query.dept));
  } catch (error) {
    return handleError(error, "queue");
  }
}
