import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as LOGIN } from "@/app/api/auth/login/route";
import { POST as SIGNUP } from "@/app/api/auth/signup/route";
import { GET as STATS } from "@/app/api/staff/stats/route";
import { resetAuth } from "@/server/auth";
import { resetLockouts } from "@/server/lockout";
import { resetRateLimits } from "@/server/rate-limit";
import { bookToken, resetStore, tokensForUser } from "@/server/store";
import { currentUser } from "@/server/auth";

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

function post(path: string, body: unknown): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function sessionCookie(response: Response): string {
  return (response.headers.get("set-cookie") ?? "").split(";")[0];
}

beforeEach(() => {
  resetAuth();
  resetLockouts();
  resetRateLimits();
  resetStore(Date.now(), false);
});

describe("accounts", () => {
  it("signs up a patient only (a role in the body is ignored), and refuses a duplicate email", async () => {
    const response = await SIGNUP(post("/api/auth/signup", { name: "Sample Patient", email: "p@example.com", password: "longpass1", role: "hospital" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, user: { role: "patient", email: "p@example.com" } });
    const me = currentUser(new Request("http://localhost/", { headers: { cookie: sessionCookie(response) } }));
    expect(me?.role).toBe("patient");

    const again = await SIGNUP(post("/api/auth/signup", { name: "Sample Patient", email: "P@example.com", password: "longpass1" }));
    expect(again.status).toBe(409);
  });

  it("gives the same error for a wrong email and a wrong password", async () => {
    const wrongEmail = await LOGIN(post("/api/auth/login", { email: "nobody@example.com", password: "Admin@2026" }));
    const wrongPassword = await LOGIN(post("/api/auth/login", { email: "admin@samplecity.hospital", password: "nope" }));
    expect(wrongEmail.status).toBe(401);
    expect(await wrongEmail.json()).toEqual(await wrongPassword.json());
  });

  it("lets the seeded hospital admin use staff routes without the PIN; patients can't", async () => {
    const admin = await LOGIN(post("/api/auth/login", { email: "admin@samplecity.hospital", password: "Admin@2026" }));
    expect(admin.status).toBe(200);
    const asAdmin = await STATS(new Request("http://localhost/api/staff/stats", { headers: { cookie: sessionCookie(admin) } }));
    expect(asAdmin.status).toBe(200);

    const patient = await SIGNUP(post("/api/auth/signup", { name: "Sample Patient", email: "q@example.com", password: "longpass1" }));
    const asPatient = await STATS(new Request("http://localhost/api/staff/stats", { headers: { cookie: sessionCookie(patient) } }));
    expect(asPatient.status).toBe(401);
  });

  it("lists a patient's own tokens, newest first", () => {
    const now = Date.now();
    const slots = [1, 2].map((d) => new Date(now + d * 24 * 60 * 60 * 1000));
    const day = (date: Date) => new Date(date.getTime() + 330 * 60 * 1000).toISOString().slice(0, 10);
    const first = bookToken({ name: "Sample A", phone: "9000000001", deptId: "ENT", slotStart: new Date(`${day(slots[0])}T10:00:00+05:30`).toISOString(), source: "form", userId: "u1" });
    const second = bookToken({ name: "Sample A", phone: "9000000001", deptId: "ENT", slotStart: new Date(`${day(slots[1])}T10:00:00+05:30`).toISOString(), source: "agent", userId: "u1" });
    bookToken({ name: "Sample B", phone: "9000000002", deptId: "ENT", slotStart: new Date(`${day(slots[0])}T10:15:00+05:30`).toISOString(), source: "form" });
    expect(tokensForUser("u1").map((t) => t.code)).toEqual([second.code, first.code]);
  });
});
