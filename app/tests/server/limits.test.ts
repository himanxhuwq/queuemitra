import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/agent/route";
import { agentInputSchema } from "@/lib/contracts";
import { resetRateLimits } from "@/server/rate-limit";
import { attemptPin, resetPinGuard } from "@/server/staff-session";

function agentRequest(text: string, ip: string): Request {
  return new Request("http://localhost/api/agent", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify({ messages: [{ role: "user", text }], lang: "en" }),
  });
}

const savedKey = process.env.GEMINI_API_KEY;
beforeEach(() => {
  delete process.env.GEMINI_API_KEY; // offline: no real Gemini calls
  resetRateLimits();
  resetPinGuard();
});
afterEach(() => {
  if (savedKey) process.env.GEMINI_API_KEY = savedKey;
});

describe("R2: emergencies are never rate-limited", () => {
  it("answers 'chest pain' with 112 after the per-visitor limit is used up", async () => {
    for (let i = 0; i < 8; i += 1) await POST(agentRequest("hello", "1.1.1.1"));
    const limited = await POST(agentRequest("hello", "1.1.1.1"));
    expect(limited.status).toBe(429);

    const emergency = await POST(agentRequest("chest pain, help", "1.1.1.1"));
    expect(emergency.status).toBe(200);
    expect(await emergency.json()).toMatchObject({ emergency: true });
  });

  it("ignores a faked x-forwarded-for off Vercel, so rotating it doesn't reset the limit", async () => {
    for (let i = 0; i < 8; i += 1) await POST(agentRequest("hello", `10.0.0.${i}`));
    const limited = await POST(agentRequest("hello", "10.0.0.99"));
    expect(limited.status).toBe(429);
  });
});

describe("R4: wrong PINs lock staff login for everyone", () => {
  it("locks after 10 wrong PINs in 5 minutes, refuses even the right PIN, then unlocks", () => {
    const start = 1_000_000;
    for (let i = 0; i < 10; i += 1) expect(attemptPin(String(1000 + i), start + i)).toBe("wrong");
    expect(attemptPin("4321", start + 20)).toBe("locked");
    expect(attemptPin("4321", start + 5 * 60 * 1000 + 20)).toBe("ok");
  });
});

describe("Y1: bad agent input", () => {
  it("rejects an empty messages list as invalid input instead of crashing", () => {
    expect(agentInputSchema.safeParse({ messages: [] }).success).toBe(false);
  });
});
