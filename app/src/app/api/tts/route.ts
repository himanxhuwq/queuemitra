// Reads assistant replies aloud with ElevenLabs. The key stays on the server.
// Without ELEVENLABS_API_KEY this answers 501 and the browser falls back to its own voices.
import { ttsSchema } from "@/lib/contracts";
import { globalRateLimit, handleError, rateLimit, readBody } from "@/server/http";

const DEFAULT_VOICE = "21m00Tcm4TlvDq8ikWAM"; // ElevenLabs "Rachel"

export async function POST(request: Request): Promise<Response> {
  try {
    const key = process.env.ELEVENLABS_API_KEY;
    if (!key) return new Response(null, { status: 501 });
    rateLimit(request, "tts");
    globalRateLimit("ttsGlobal");
    const input = await readBody(request, ttsSchema);
    const voice = process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE;
    const model = process.env.ELEVENLABS_MODEL || "eleven_multilingual_v2";
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_64`, {
      method: "POST",
      headers: { "xi-api-key": key, "content-type": "application/json", accept: "audio/mpeg" },
      body: JSON.stringify({ text: input.text, model_id: model, voice_settings: { stability: 0.5, similarity_boost: 0.75 } }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok || !res.body) return new Response(null, { status: 502 });
    return new Response(res.body, { status: 200, headers: { "content-type": "audio/mpeg", "cache-control": "no-store" } });
  } catch (error) {
    return handleError(error, "tts");
  }
}
