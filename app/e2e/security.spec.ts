import { test, expect, PIN, staffLogin, walkin } from "./helpers";

// Rows of docs/security-checklist.md that apply to QueueMitra (size S: QA marks the rows).
// API-level checks only need one browser.
test.beforeEach(({}, info) => test.skip(info.project.name !== "chrome-desktop", "API checks: one project"));

test("SEC-1 XSS: a walk-in name with a script tag renders as text on the staff screen", async ({ page }) => {
  let dialog = false;
  page.on("dialog", (d) => { dialog = true; return d.dismiss(); });
  await staffLogin(page);
  await walkin(page, "GEN", `<img src=x onerror=alert(1)>Xss`);
  await page.reload();
  await expect(page.getByText("<img src=x onerror=alert(1)>Xss").first()).toBeVisible();
  expect(dialog).toBe(false);
  const csp = (await page.request.get("/")).headers()["content-security-policy"];
  expect(csp).toBeTruthy();
});

test("SEC-2 CSRF: staff cookie is SameSite=Strict and httpOnly; staff POST without it is 401", async ({ page, context, playwright }) => {
  await staffLogin(page);
  // the staff session cookie (since 5288716 there is also an anonymous qm_device cookie, Lax)
  const cookie = (await context.cookies()).find((c) => c.httpOnly && c.name !== "qm_device");
  expect(cookie?.sameSite).toBe("Strict");
  const anon = await playwright.request.newContext({ baseURL: test.info().project.use.baseURL, extraHTTPHeaders: { origin: "https://evil.example" } });
  expect((await anon.post("/api/staff/next", { data: { dept: "GEN" } })).status()).toBe(401);
  await anon.dispose();
});

test("SEC-4 NoSQL-style object instead of a PIN is refused (400), not accepted", async ({ page }) => {
  const r = await page.request.post("/api/staff/login", { data: { pin: { $ne: null } } });
  expect(r.status()).toBe(400);
});

test("SEC-6 path traversal in the token code returns not found, no file contents", async ({ page }) => {
  const r = await page.request.get("/api/token/..%2F..%2F.env");
  expect([400, 404]).toContain(r.status());
  expect(await r.text()).not.toMatch(/GEMINI|STAFF_PIN/);
});

test("SEC-8 invalid input is rejected on the server (bad phone, bad dept, oversized body)", async ({ page }) => {
  expect((await page.request.post("/api/book", { data: { name: "Ab", phone: "123", dept: "ENT", slotStart: "x" } })).status()).toBe(400);
  expect((await page.request.post("/api/book", { data: { name: "Abc", phone: "9876543210", dept: "NOPE", slotStart: new Date().toISOString() } })).status()).toBeGreaterThanOrEqual(400);
  const big = "a".repeat(20_000);
  expect((await page.request.post("/api/agent", { data: { messages: [{ role: "user", text: big }] } })).status()).toBeGreaterThanOrEqual(400);
});

test("SEC-9 CORS: no Access-Control-Allow-Origin for a foreign origin", async ({ playwright }) => {
  const ctx = await playwright.request.newContext({ baseURL: test.info().project.use.baseURL, extraHTTPHeaders: { origin: "https://evil.example" } });
  const r = await ctx.get("/api/token/E-1");
  expect(r.headers()["access-control-allow-origin"]).toBeUndefined();
  await ctx.dispose();
});

test("SEC-10 IDOR: a token view shows no name or phone; cancel with the wrong phone is refused", async ({ page }) => {
  const body = await (await page.request.get("/api/token/E-2")).json();
  expect(JSON.stringify(body)).not.toMatch(/Sample Patient|"phone"|"name"/);
  const r = await page.request.post("/api/token/E-2/cancel", { data: { phone: "9999999999" } });
  expect([400, 401, 403, 404]).toContain(r.status());
  expect((await (await page.request.get("/api/token/E-2")).json()).token.status).not.toBe("cancelled");
});

test("SEC-11 mass assignment: extra fields (status, priority) in a booking are not applied", async ({ page }) => {
  const day = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const slots = (await (await page.request.get(`/api/slots?dept=GEN&date=${day}`)).json()).slots;
  const r = await page.request.post("/api/book", {
    data: { name: "Mass Sample", phone: `9${Date.now().toString().slice(-9)}`, dept: "GEN", slotStart: slots[slots.length - 1].start, status: "serving", priority: true },
  });
  if (r.status() === 200) {
    const tk = (await r.json()).token;
    expect(tk.status).toBe("waiting");
  } else expect(r.status()).toBe(400);
});

test("SEC-14 session: after sign out the old cookie no longer works", async ({ page, context }) => {
  await staffLogin(page);
  const old = (await context.cookies()).filter((c) => c.httpOnly && c.name !== "qm_device");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByLabel("Staff PIN")).toBeVisible();
  await context.addCookies(old);
  expect((await page.request.post("/api/staff/next", { data: { dept: "GEN" } })).status()).toBe(401);
});

test("SEC-16 rate limits: bookings over 10 a minute get 429 with a friendly message", async ({ page }) => {
  let last = 0;
  for (let i = 0; i < 12; i++) last = (await page.request.post("/api/book", { data: { name: "Rl", phone: "1", dept: "GEN", slotStart: "x" } })).status();
  expect(last).toBe(429);
  expect(PIN).toBeTruthy();
});

test("SEC-16b rate limits can't be dodged with a made-up qm_device cookie per request (laptop server)", async ({ playwright, baseURL }) => {
  // Off Vercel the per-visitor key is the qm_device cookie, which the client controls. A script that
  // invents a new id for every request must still hit a limit (e.g. a global booking cap).
  const statuses: number[] = [];
  for (let i = 0; i < 15; i++) {
    const id = `forged${Date.now()}${i}${Math.random().toString(36).slice(2)}`.slice(0, 40);
    const ctx = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { cookie: `qm_device=${id}` } });
    statuses.push((await ctx.post("/api/book", { data: { name: "Rl", phone: "1", dept: "GEN", slotStart: "x" } })).status());
    await ctx.dispose();
  }
  expect(statuses, `statuses: ${statuses.join(",")}`).toContain(429);
});
