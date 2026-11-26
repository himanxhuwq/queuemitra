import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/staff/stats/route";
import { POST as AGENT } from "@/app/api/agent/route";
import type { StaffStatsResponse } from "@/lib/contracts";
import { resetAgentStats } from "@/server/agent-stats";
import { resetRateLimits } from "@/server/rate-limit";
import { createSession } from "@/server/staff-session";
import { addWalkin, bookToken, callNext, resetStore } from "@/server/store";

vi.mock("next/server", () => ({ connection: async () => {} }));

const NOW = Date.parse("2026-11-26T03:00:00Z"); // 08:30 India time

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  resetStore(NOW, false);
  resetRateLimits();
  resetAgentStats();
  delete process.env.GEMINI_API_KEY;
});

function statsRequest(cookie?: string): Request {
  return new Request("http://localhost/api/staff/stats", { headers: cookie ? { cookie } : {} });
}

describe("GET /api/staff/stats", () => {
  it("needs the staff session, then counts today's queue and the assistant", async () => {
    expect((await GET(statsRequest())).status).toBe(401);

    const slot = new Date("2026-11-26T09:00:00+05:30").toISOString();
    bookToken({ name: "Sample A", phone: "9000000001", deptId: "ENT", slotStart: slot, source: "form" }, NOW);
    addWalkin({ name: "Sample B", deptId: "ENT" }, NOW);
    callNext("ENT", NOW);
    callNext("ENT", NOW); // first one done, second serving
    const agentCall = (text: string) =>
      AGENT(new Request("http://localhost/api/agent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: [{ role: "user", text }] }),
      }));
    await agentCall("chest pain");
    await agentCall("hello"); // no key: offline fallback

    const response = await GET(statsRequest(`qm_staff=${createSession()}`));
    const stats = (await response.json()) as StaffStatsResponse;
    expect(response.status).toBe(200);
    expect(stats).toMatchObject({
      tokensToday: 2,
      waitingNow: 0,
      servedToday: 1,
      bookingsBySource: { agent: 0, form: 1, walkin: 1 },
      gemini: { messagesToday: 2, emergencyRedirects: 1, fallbackReplies: 1, toolCallsToday: 0, bookingsViaAgent: 0 },
    });
    expect(stats.perDept.find((d) => d.dept === "ENT")).toMatchObject({ served: 1, waiting: 0, avgMinutes: 6 });
  });
});
