import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/agent/route";
import { proxy } from "@/proxy";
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

describe("per-device limits on a laptop server (not Vercel)", () => {
  function fromDevice(text: string, deviceId: string | null): Request {
    const request = agentRequest(text, "10.0.0.1");
    if (deviceId) request.headers.set("cookie", `qm_device=${deviceId}`);
    return request;
  }

  it("gives each device its own 8 messages a minute; cookie-less requests share one count", async () => {
    const phoneA = "aaaaaaaaaaaaaaaaaaaaaaaa";
    const phoneB = "bbbbbbbbbbbbbbbbbbbbbbbb";
    for (let i = 0; i < 8; i += 1) await POST(fromDevice("hello", phoneA));
    expect((await POST(fromDevice("hello", phoneA))).status).toBe(429);
    expect((await POST(fromDevice("hello", phoneB))).status).toBe(503); // offline reply, not limited

    for (let i = 0; i < 8; i += 1) await POST(fromDevice("hello", null));
    expect((await POST(fromDevice("hello", null))).status).toBe(429);
  });

  it("sets an httpOnly device cookie on the first visit only", async () => {
    const first = proxy(new NextRequest("http://localhost/"));
    const cookie = first.cookies.get("qm_device");
    expect(cookie?.value).toMatch(/^[a-f0-9]{32}$/);
    expect(cookie?.httpOnly).toBe(true);

    const again = proxy(new NextRequest("http://localhost/", { headers: { cookie: `qm_device=${cookie?.value}` } }));
    expect(again.cookies.get("qm_device")).toBeUndefined();
  });
});
