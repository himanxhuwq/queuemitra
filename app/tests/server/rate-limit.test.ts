import { beforeEach, describe, expect, it } from "vitest";
import { resetRateLimits, takeToken } from "@/server/rate-limit";

beforeEach(() => resetRateLimits());

describe("rate limiter", () => {
  it("allows 8 agent messages a minute per IP, then refills", () => {
    const start = 1_000_000;
    for (let i = 0; i < 8; i += 1) expect(takeToken("agent", "1.2.3.4", start)).toBe(true);
    expect(takeToken("agent", "1.2.3.4", start)).toBe(false);
    expect(takeToken("agent", "5.6.7.8", start)).toBe(true); // other IPs are not affected
    expect(takeToken("agent", "1.2.3.4", start + 60_000)).toBe(true);
  });

  it("allows 5 staff login attempts a minute", () => {
    for (let i = 0; i < 5; i += 1) expect(takeToken("staffLogin", "1.2.3.4", 0)).toBe(true);
    expect(takeToken("staffLogin", "1.2.3.4", 0)).toBe(false);
  });
});
