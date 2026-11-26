// The only place the app talks to Gemini. The key is read from GEMINI_API_KEY on the server only.
import { type Content, type FunctionCall, FunctionCallingConfigMode, type FunctionDeclaration, GoogleGenAI } from "@google/genai";

export const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const CALL_TIMEOUT_MS = 15_000;
const RETRY_DELAY_MS = 400;

export type ModelTurn = { content?: Content; functionCalls: FunctionCall[]; text: string };

export type GenerateOptions = {
  system: string;
  tools: FunctionDeclaration[];
  allowTools: boolean;
  signal: AbortSignal; // the whole request's deadline
};

export type Generate = (contents: Content[], options: GenerateOptions) => Promise<ModelTurn>;

/** "quota" = Gemini said 429; "timeout" = our 15 s limit; "error" = anything else. */
export class GeminiFailure extends Error {
  constructor(public kind: "quota" | "timeout" | "error", public status?: number) {
    super(`gemini ${kind}`);
  }
}

let cachedClient: { key: string; client: GoogleGenAI } | undefined;

function client(key: string): GoogleGenAI {
  if (cachedClient?.key !== key) {
    // SDK retries are off; we retry once ourselves, only on a 5xx.
    cachedClient = { key, client: new GoogleGenAI({ apiKey: key, httpOptions: { retryOptions: { attempts: 1 } } }) };
  }
  return cachedClient.client;
}

let warnedMissingKey = false;

/** Returns the real Gemini caller, or null (and one warning) when no key is set. */
export function geminiFromEnv(): Generate | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    if (!warnedMissingKey) {
      console.warn("[agent] GEMINI_API_KEY is not set: the assistant replies 'offline' and the booking form still works.");
      warnedMissingKey = true;
    }
    return null;
  }
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  return (contents, options) => generateWithRetry(client(key), model, contents, options);
}

async function generateWithRetry(ai: GoogleGenAI, model: string, contents: Content[], options: GenerateOptions): Promise<ModelTurn> {
  try {
    return await generateOnce(ai, model, contents, options);
  } catch (error) {
    if (!(error instanceof GeminiFailure) || error.kind !== "error" || (error.status ?? 0) < 500) throw error;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    return generateOnce(ai, model, contents, options);
  }
}

async function generateOnce(ai: GoogleGenAI, model: string, contents: Content[], options: GenerateOptions): Promise<ModelTurn> {
  const signal = AbortSignal.any([options.signal, AbortSignal.timeout(CALL_TIMEOUT_MS)]);
  try {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: options.system,
        tools: [{ functionDeclarations: options.tools }],
        toolConfig: {
          functionCallingConfig: {
            mode: options.allowTools ? FunctionCallingConfigMode.AUTO : FunctionCallingConfigMode.NONE,
          },
        },
        maxOutputTokens: 600,
        abortSignal: signal,
      },
    });
    return {
      content: response.candidates?.[0]?.content, // kept whole so thought signatures go back to the model
      functionCalls: response.functionCalls ?? [],
      text: response.text ?? "",
    };
  } catch (error) {
    if (signal.aborted) throw new GeminiFailure("timeout");
    const status = typeof (error as { status?: unknown }).status === "number" ? (error as { status: number }).status : undefined;
    throw new GeminiFailure(status === 429 ? "quota" : "error", status);
  }
}

// ---------- at most 3 Gemini conversations at once, with a short wait queue ----------

const MAX_IN_FLIGHT = 3;
const MAX_WAITING = 6;
const MAX_WAIT_MS = 8_000;

let inFlight = 0;
const waiting: Array<() => void> = [];

/** Resolves to a release function, or null when the assistant is too busy. */
export function acquireGeminiSlot(): Promise<(() => void) | null> {
  if (inFlight < MAX_IN_FLIGHT) {
    inFlight += 1;
    return Promise.resolve(onceRelease());
  }
  if (waiting.length >= MAX_WAITING) return Promise.resolve(null);

  return new Promise((resolve) => {
    const wake = () => {
      clearTimeout(timer);
      inFlight += 1;
      resolve(onceRelease());
    };
    const timer = setTimeout(() => {
      const index = waiting.indexOf(wake);
      if (index >= 0) waiting.splice(index, 1);
      resolve(null);
    }, MAX_WAIT_MS);
    waiting.push(wake);
  });
}

function onceRelease(): () => void {
  let released = false;
  return () => {
    if (released) return;
    released = true;
    inFlight -= 1;
    waiting.shift()?.();
  };
}
