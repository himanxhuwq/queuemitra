import type { FunctionCall } from "@google/genai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleAgent, MAX_TOOL_ROUNDS, maskPhonesInText, runTool } from "@/server/agent";
import { EMERGENCY, OFFLINE } from "@/server/agent-text";
import { acquireGeminiSlot, GeminiFailure, type Generate, type ModelTurn } from "@/server/gemini";
import { issueOtp, resetOtp, verifyOtp } from "@/server/otp";
import { resetRateLimits } from "@/server/rate-limit";
import { getTokenView, resetStore } from "@/server/store";
import { isEmergency } from "@/server/agent-text";

const NOW = Date.parse("2026-11-26T03:00:00Z"); // 08:30 India time
const SLOT = new Date("2026-11-26T09:00:00+05:30").toISOString();

function call(name: string, args: Record<string, unknown>): ModelTurn {
  const functionCall: FunctionCall = { id: name, name, args };
  return { content: { role: "model", parts: [{ functionCall }] }, functionCalls: [functionCall], text: "" };
}
const say = (text: string): ModelTurn => ({ functionCalls: [], text });

/** A fake Gemini that plays back the given turns in order. */
function scripted(...turns: ModelTurn[]) {
  return vi.fn<Generate>(async () => turns.shift() ?? say("ok"));
}

const user = (text: string) => ({ messages: [{ role: "user" as const, text }] });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  resetStore(NOW, false);
  resetRateLimits();
});
afterEach(() => vi.useRealTimers());

describe("agent safety", () => {
  it("redirects emergencies before Gemini, even with no API key", async () => {
    const result = await handleAgent(user("My father had an accident and is bleeding"), null);
    expect(result).toEqual({ status: 200, body: { reply: EMERGENCY.en, actions: [], emergency: true } });
  });

  it("answers emergencies in Hindi and Bengali script", async () => {
    const hindi = await handleAgent(user("मेरी माँ बेहोश हो गई"), null);
    const bengali = await handleAgent(user("বুকে ব্যথা হচ্ছে"), scripted());
    expect(hindi.body.reply).toBe(EMERGENCY.hi);
    expect(bengali.body.reply).toBe(EMERGENCY.bn);
  });

  it("says offline in the chosen language when no key is set", async () => {
    const result = await handleAgent({ ...user("hello"), lang: "bn" }, null);
    expect(result.status).toBe(503);
    expect(result.body.reply).toBe(OFFLINE.bn);
  });

  it("returns 503 with a friendly reply when Gemini's quota is hit", async () => {
    const generate = vi.fn<Generate>(async () => {
      throw new GeminiFailure("quota", 429);
    });
    const result = await handleAgent(user("slots for ENT tomorrow?"), generate);
    expect(result.status).toBe(503);
    expect(result.body.reply).toBe(OFFLINE.en);
  });
});

describe("agent tools", () => {
  it("refuses to book until the mobile number is verified with a code", () => {
    resetOtp();
    const outcome = runTool({ name: "book_appointment", args: { name: "Sample Patient", phone: "9876543210", dept: "ENT", slotStart: SLOT } });
    expect(outcome.action.ok).toBe(false);
    expect(outcome.action.summary).toMatch(/verify/i);
    expect(() => getTokenView("E-1")).toThrow();
  });

  it("checks slots, books, and masks the phone in actions and the reply", async () => {
    resetOtp();
    verifyOtp("agent", "9876543210", issueOtp("agent", "9876543210"));
    const generate = scripted(
      call("check_slots", { dept: "ENT", date: "2026-11-26" }),
      call("book_appointment", { name: "Sample Patient", phone: "9876543210", dept: "ENT", slotStart: SLOT }),
      say("Booked E-1 for 9876543210."),
    );
    const result = await handleAgent(user("yes, book it"), generate);
    const body = JSON.stringify(result.body);

    expect(result.status).toBe(200);
    expect(body).not.toContain("9876543210");
    expect(result.body.reply).toBe("Booked E-1 for ******3210.");
    expect(result.body.actions.map((a) => [a.tool, a.ok])).toEqual([
      ["check_slots", true],
      ["book_appointment", true],
    ]);
    expect(result.body.actions[1].args.phone).toBe("******3210");
    expect("token" in result.body && result.body.token?.code).toBe("E-1");
  });

  it("re-validates tool arguments and refuses tools that aren't the assistant's", () => {
    const badPhone = runTool({ name: "book_appointment", args: { name: "Sample Patient", phone: "12345", dept: "ENT", slotStart: SLOT } });
    const staffAction = runTool({ name: "call_next", args: { dept: "ENT" } });
    expect(badPhone.action.ok).toBe(false);
    expect(staffAction.action).toMatchObject({ ok: false, summary: "Not an assistant tool" });
    expect(() => getTokenView("E-1")).toThrow(); // nothing was booked
  });

  it("stops after 4 tool rounds and forces a spoken answer", async () => {
    const generate = vi.fn<Generate>(async (_contents, options) =>
      options.allowTools ? call("get_hospital_info", {}) : say("Here is the information."),
    );
    const result = await handleAgent(user("tell me everything"), generate);
    expect(generate).toHaveBeenCalledTimes(MAX_TOOL_ROUNDS + 1);
    expect(result.body.actions).toHaveLength(MAX_TOOL_ROUNDS);
    expect(result.body.reply).toBe("Here is the information.");
  });
});

describe("emergency words", () => {
  it("match whole words, curly apostrophes and the spec's phrases", () => {
    expect(isEmergency("I can’t breathe")).toBe(true);
    expect(isEmergency("accident, lots of bleeding")).toBe(true);
    expect(isEmergency("सांस नहीं आ रही")).toBe(true);
    expect(isEmergency("বুকে ব্যথা হচ্ছে")).toBe(true);
    expect(isEmergency("Does my shirt fit? The outfits and benefits")).toBe(false);
    expect(isEmergency("I accidentally booked the wrong day")).toBe(false);
    expect(isEmergency("এই বিষয়ে জানতে চাই")).toBe(false); // "about this topic"
  });
});

describe("helpers", () => {
  it("masks phone numbers in any digit script but leaves dates and 112 alone", () => {
    expect(maskPhonesInText("Call 98765 43210 or ৯৮৭৬৫৪৩২১০")).toBe("Call ******3210 or ******৩২১০");
    expect(maskPhonesInText("On 2026-11-27 at 10:15, or call 112")).toBe("On 2026-11-27 at 10:15, or call 112");
  });

  it("lets at most 3 conversations run, queues 6, and turns the rest away", async () => {
    const releases = await Promise.all([acquireGeminiSlot(), acquireGeminiSlot(), acquireGeminiSlot()]);
    const queued = Array.from({ length: 6 }, () => acquireGeminiSlot());
    expect(await acquireGeminiSlot()).toBeNull();
    releases.forEach((release) => release?.());
    for (const waiting of queued) {
      const release = await waiting; // each queued caller gets a slot as one frees up
      expect(release).toBeTypeOf("function");
      release?.();
    }
  });
});
