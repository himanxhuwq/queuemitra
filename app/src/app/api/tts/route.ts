// Reads Mitra's replies aloud with ElevenLabs. The key stays on the server.
// Without ELEVENLABS_API_KEY this answers 501 and the browser falls back to its own voices.
//
// Voice: an Indian voice. ELEVENLABS_VOICE_ID wins when set; otherwise the first voice in the
// account whose accent or language is Indian (Hindi, Bengali...) is picked once and reused.
import { ttsSchema } from "@/lib/contracts";
import { globalRateLimit, handleError, rateLimit, readBody } from "@/server/http";

const FALLBACK_VOICE = "21m00Tcm4TlvDq8ikWAM"; // ElevenLabs "Rachel", only if no Indian voice exists
const INDIAN = /indian|hindi|bengali|bangla|india/i;

type Voice = { voice_id: string; name?: string; labels?: Record<string, string>; verified_languages?: { language?: string; accent?: string }[] };
let pickedVoice: string | null = null;

async function indianVoice(key: string): Promise<string> {
  if (process.env.ELEVENLABS_VOICE_ID) return process.env.ELEVENLABS_VOICE_ID;
  if (pickedVoice) return pickedVoice;
  try {
    const res = await fetch("https://api.elevenlabs.io/v1/voices", { headers: { "xi-api-key": key }, signal: AbortSignal.timeout(8000) });
    if (res.ok) {
      const { voices = [] } = (await res.json()) as { voices?: Voice[] };
      const hit = voices.find(
        (v) =>
          INDIAN.test(`${v.labels?.accent ?? ""} ${v.labels?.language ?? ""} ${v.labels?.description ?? ""} ${v.name ?? ""}`) ||
          (v.verified_languages ?? []).some((l) => l.language === "hi" || l.language === "bn" || INDIAN.test(l.accent ?? "")),
      );
      pickedVoice = hit?.voice_id ?? FALLBACK_VOICE;
      return pickedVoice;
    }
  } catch {
    // network trouble: use the fallback for this reply and try again next time
  }
  return FALLBACK_VOICE;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const key = process.env.ELEVENLABS_API_KEY;
    if (!key) return new Response(null, { status: 501 });
    rateLimit(request, "tts");
    globalRateLimit("ttsGlobal");
    const input = await readBody(request, ttsSchema);
    const voice = await indianVoice(key);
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
