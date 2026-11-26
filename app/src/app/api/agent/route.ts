import { agentInputSchema, type AgentLang } from "@/lib/contracts";
import { handleAgent } from "@/server/agent";
import { OFFLINE, SLOW_DOWN } from "@/server/agent-text";
import { geminiFromEnv } from "@/server/gemini";
import { clientIp, json, readBody } from "@/server/http";
import { takeToken } from "@/server/rate-limit";
import { QueueError } from "@/server/store";

// Gemini is called from src/server/gemini.ts, only on the server.
export async function POST(request: Request): Promise<Response> {
  const lang = langHint(request);
  if (!takeToken("agent", clientIp(request))) {
    return json({ error: SLOW_DOWN[lang], reply: SLOW_DOWN[lang], actions: [] }, 429);
  }
  try {
    const input = await readBody(request, agentInputSchema);
    const result = await handleAgent(input, geminiFromEnv());
    return json(result.body, result.status);
  } catch (error) {
    if (error instanceof QueueError) return json({ error: error.message, reply: error.message, actions: [] }, error.status);
    const ref = crypto.randomUUID().slice(0, 8);
    console.error(`[agent-route] ref=${ref} ${error instanceof Error ? error.name : "unknown"}`);
    return json({ error: OFFLINE[lang], reply: OFFLINE[lang], actions: [] }, 503);
  }
}

/** Language for messages sent before the body is read (rate limit, crashes): from Accept-Language. */
function langHint(request: Request): AgentLang {
  const header = request.headers.get("accept-language") ?? "";
  if (header.startsWith("bn")) return "bn";
  if (header.startsWith("hi")) return "hi";
  return "en";
}
