import { agentInputSchema, type AgentLang } from "@/lib/contracts";
import { emergencyResult, handleAgent } from "@/server/agent";
import { countAgent } from "@/server/agent-stats";
import { patientId } from "@/server/auth";
import { OFFLINE, SLOW_DOWN } from "@/server/agent-text";
import { geminiFromEnv } from "@/server/gemini";
import { clientIp, json, readBody } from "@/server/http";
import { takeToken } from "@/server/rate-limit";
import { QueueError } from "@/server/store";

// Gemini is called from src/server/gemini.ts, only on the server.
export async function POST(request: Request): Promise<Response> {
  let lang = langHint(request);
  try {
    const input = await readBody(request, agentInputSchema); // capped at 16 KB, cheap to read first
    lang = input.lang ?? lang;
    countAgent("messagesToday");
    const emergency = emergencyResult(input); // before any limit: an emergency always gets the 112 reply
    if (emergency) {
      countAgent("emergencyRedirects");
      return json(emergency.body, emergency.status);
    }
    if (!takeToken("agent", clientIp(request))) {
      countAgent("fallbackReplies");
      return json({ error: SLOW_DOWN[lang], reply: SLOW_DOWN[lang], actions: [] }, 429);
    }
    const result = await handleAgent(input, geminiFromEnv(), patientId(request), clientIp(request));
    if (result.status !== 200) countAgent("fallbackReplies");
    if ("emergency" in result.body && result.body.emergency) countAgent("emergencyRedirects");
    return json(result.body, result.status);
  } catch (error) {
    if (error instanceof QueueError) return json({ error: error.message, reply: error.message, actions: [] }, error.status);
    const ref = crypto.randomUUID().slice(0, 8);
    console.error(`[agent-route] ref=${ref} ${error instanceof Error ? error.name : "unknown"}`);
    return json({ error: OFFLINE[lang], reply: OFFLINE[lang], actions: [] }, 503);
  }
}

/** Language for errors before the body is parsed: from Accept-Language. */
function langHint(request: Request): AgentLang {
  const header = request.headers.get("accept-language") ?? "";
  if (header.startsWith("bn")) return "bn";
  if (header.startsWith("hi")) return "hi";
  return "en";
}
