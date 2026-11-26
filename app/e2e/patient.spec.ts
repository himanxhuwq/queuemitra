import { test, expect, t, dept, randomPhone, openAgent, staffLogin } from "./helpers";

test.describe("language", () => {
  test.use({ lang: null });
  test("AC-01 fresh browser shows the chooser; Bengali sticks after reload", async ({ page }) => {
    await page.goto("/");
    for (const n of [/বাংলা/, /हिंदी/, /English/]) await expect(page.getByRole("button", { name: n })).toBeVisible();
    await page.getByRole("button", { name: /বাংলা/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: t("bn", "homeTitle") })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: t("bn", "homeTitle") })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "bn");
    await expect(page.getByRole("button", { name: /English/ })).toHaveCount(0);
  });
});

test("AC-02 switching to Hindi changes labels, html lang, token page and board", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: t("en", "homeTitle") })).toBeVisible();
  await page.getByLabel("Language").selectOption("hi");
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(page.getByRole("heading", { level: 1, name: t("hi", "homeTitle") })).toBeVisible();
  await expect(page.getByRole("heading", { name: t("hi", "step1Title") })).toBeVisible();
  await expect(page.getByRole("heading", { name: t("hi", "departments") })).toBeVisible();
  await page.goto("/token/E-1");
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(page.getByText(t("hi", "yourToken")).first()).toBeVisible();
  await page.goto("/queue");
  await expect(page.getByRole("heading", { level: 1, name: t("hi", "boardTitle") })).toBeVisible();
  await expect(page.getByText(t("hi", "nowServing")).first()).toBeVisible();
});

test.describe("form booking", () => {
  async function toStep3(page: import("@playwright/test").Page, prefix = "E") {
    await page.goto("/");
    const book = page.locator("#book");
    await book.getByRole("button", { name: new RegExp(dept("en", prefix).replace(/[()]/g, "\\$&")) }).click();
    await book.getByText(t("en", "tomorrow"), { exact: true }).click();
    await book.getByRole("button", { pressed: false, disabled: false }).filter({ hasText: /left/ }).first().click();
    await expect(book.getByRole("heading", { name: t("en", "step3Title") })).toBeVisible();
    return book;
  }

  test("AC-06 ENT, tomorrow, a free slot, name + phone -> token page", async ({ page }) => {
    const book = await toStep3(page);
    await book.getByLabel("Patient name").fill("Form Sample");
    await book.getByLabel(t("en", "phoneLabel")).fill(randomPhone());
    await book.getByRole("button", { name: "Get my token" }).click();
    await expect(page).toHaveURL(/\/token\/E-\d+$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/E-\d+/);
  });

  test("AC-07 9-digit phone and 1-letter name show inline errors and book nothing", async ({ page }) => {
    const book = await toStep3(page);
    let posted = 0;
    page.on("request", (r) => r.url().includes("/api/book") && posted++);
    await book.getByLabel("Patient name").fill("A");
    await book.getByLabel(t("en", "phoneLabel")).fill("987654321");
    await book.getByRole("button", { name: "Get my token" }).click();
    await expect(book.getByText(t("en", "errName"))).toBeVisible();
    await expect(book.getByText(t("en", "errPhone"))).toBeVisible();
    await expect(book.getByLabel("Patient name")).toBeFocused();
    expect(posted).toBe(0);
    await expect(page).toHaveURL(/\/$/);
  });

  test("AC-07b full slots are disabled in step 2", async ({ page }) => {
    await page.route("**/api/slots**", async (route) => {
      const res = await route.fetch();
      const body = await res.json();
      body.slots = body.slots.map((s: { start: string; left: number }, i: number) => ({ ...s, left: i === 0 ? 0 : s.left }));
      await route.fulfill({ response: res, json: body });
    });
    await page.goto("/");
    const book = page.locator("#book");
    await book.getByRole("button", { name: /ENT/ }).click();
    await book.getByText(t("en", "tomorrow"), { exact: true }).click();
    await expect(book.getByRole("button", { name: /Full/ }).first()).toBeDisabled();
  });

  test("AC-07c server error while booking shows a message and keeps the form", async ({ page }) => {
    const book = await toStep3(page);
    await page.route("**/api/book", (r) => r.fulfill({ status: 500, json: { error: "boom" } }));
    await book.getByLabel("Patient name").fill("Error Sample");
    await book.getByLabel(t("en", "phoneLabel")).fill(randomPhone());
    await book.getByRole("button", { name: "Get my token" }).click();
    await expect(book.getByRole("alert")).toContainText(/.+/);
    await expect(book.getByLabel("Patient name")).toHaveValue("Error Sample");
  });

  test("AC-07d double tap on Get my token books one token", async ({ page }) => {
    const book = await toStep3(page);
    let posted = 0;
    page.on("request", (r) => r.url().endsWith("/api/book") && r.method() === "POST" && posted++);
    await book.getByLabel("Patient name").fill("Double Sample");
    await book.getByLabel(t("en", "phoneLabel")).fill(randomPhone());
    await book.getByRole("button", { name: "Get my token" }).dblclick();
    await expect(page).toHaveURL(/\/token\/E-\d+$/);
    expect(posted).toBe(1);
  });
});

test("AC-08 token page shows code, details, wait = position x avg; unknown token is friendly", async ({ page }) => {
  const api = (await (await page.request.get("/api/token/E-3")).json()).token;
  await page.goto("/token/E-3");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("E-3");
  for (const v of [api.deptName, api.room, api.doctor]) await expect(page.getByRole("main")).toContainText(v);
  const hosp = await (await page.request.get("/api/hospital")).json();
  const avg = hosp.departments.find((d: { prefix: string }) => d.prefix === "E").avgMinutes;
  expect(api.estWaitMin).toBe(api.position * avg);
  await page.goto("/token/Z-999");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(t("en", "tokenNotFound", { code: "Z-999" }));
  await expect(page.getByRole("link", { name: /Get my token|Book/ })).toBeVisible();
});

test("AC-11 queue board shows Now serving, Next and Waiting per department", async ({ page }) => {
  await page.goto("/queue");
  for (const p of ["G", "E", "O", "P", "Y"]) await expect(page.getByRole("heading", { level: 2, name: dept("en", p) })).toBeVisible();
  await expect(page.getByText(t("en", "nowServing"))).toHaveCount(5);
  await expect(page.getByText(/\d+ waiting|No one waiting/)).toHaveCount(5);
});

test("AC-11b empty department says 'No one waiting'", async ({ page }) => {
  await page.route("**/api/queue**", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    if (body.dept === "GEN" || route.request().url().includes("dept=GEN")) {
      body.nowServing = null; body.next = []; body.waiting = 0;
    }
    await route.fulfill({ response: res, json: body });
  });
  await page.goto("/queue");
  await expect(page.getByText(t("en", "nobody")).first()).toBeVisible();
});

test.describe("assistant", () => {
  for (const [lang, msg] of [["en", "chest pain"], ["en", "accident, lots of bleeding"], ["bn", "বুকে ব্যথা"], ["hi", "सांस नहीं आ रही"]] as const) {
    test(`AC-16 emergency '${msg}' -> 112 block, no booking`, async ({ page }) => {
      await page.addInitScript((l) => window.localStorage.setItem("qm-lang", l), lang);
      await page.goto("/");
      const box = await openAgent(page, lang);
      const resP = page.waitForResponse((r) => r.url().endsWith("/api/agent"));
      await box.fill(msg);
      await box.press("Enter");
      const body = await (await resP).json();
      expect(body.emergency).toBe(true);
      expect(JSON.stringify(body.actions)).not.toContain("book_appointment");
      const alert = page.getByRole("alert").filter({ hasText: t(lang, "emergencyBanner") });
      await expect(alert).toBeVisible();
      await expect(alert.getByRole("link", { name: t(lang, "call112") })).toHaveAttribute("href", "tel:112");
    });
  }

  test("AC-16b fixed Emergency button offers tel:112 on /, /token/E-1 and /queue", async ({ page }) => {
    for (const path of ["/", "/token/E-1", "/queue"]) {
      await page.goto(path);
      const link = page.getByRole("link", { name: /Emergency\?/ }).filter({ visible: true }).first();
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", "tel:112");
    }
  });

  test("AC-18 no key: friendly 'Assistant offline' in the chosen language, form button works, no console error", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.addInitScript(() => window.localStorage.setItem("qm-lang", "hi"));
    await page.goto("/");
    const box = await openAgent(page, "hi");
    await box.fill("मुझे कल ENT डॉक्टर चाहिए");
    await box.press("Enter");
    // server line (agent-text OFFLINE.hi) or the UI's own line, both Hindi
    await expect(page.getByText(/सहायक अभी/).first()).toBeVisible();
    await expect(page.getByText(/Error|stack|undefined/)).toHaveCount(0);
    await page.getByRole("button", { name: t("hi", "useForm") }).last().click();
    await expect(page.getByRole("heading", { name: t("hi", "step1Title") })).toBeInViewport();
    expect(errors.filter((e) => !/503|Service Unavailable/.test(e))).toEqual([]);
    test.info().annotations.push({ type: "console", description: errors.join(" | ") || "clean" });
  });

  test("AC-19 too many assistant messages -> friendly 'Too many messages', page keeps working", async ({ page }, info) => {
    test.skip(!["chrome-desktop", "safari-iphone"].includes(info.project.name), "two projects are enough");
    await page.goto("/");
    for (let i = 0; i < 8; i++) await page.request.post("/api/agent", { data: { messages: [{ role: "user", text: `hello ${i}` }], lang: "en" } });
    const box = await openAgent(page);
    await box.fill("hello again");
    await box.press("Enter");
    await expect(page.getByText(/Too many messages/).first()).toBeVisible();
    await expect(box).toBeEditable();
  });

  test("AC-03/04/05/17 AI booking replies need a Gemini key", async () => {
    test.skip(true, "needs key: GEMINI_API_KEY is not set in this environment");
  });
});

test("AC-20 phone 98xxxx3210 never appears in full (token page, token JSON, staff screen + JSON, agent JSON)", async ({ page }) => {
  const phone = randomPhone("3210");
  await page.goto("/");
  const book = page.locator("#book");
  // today (General OPD is open till 21:00) so the token shows on today's staff list
  await book.getByRole("button", { name: /General OPD/ }).click();
  const slot = book.getByRole("button", { pressed: false, disabled: false }).filter({ hasText: /left/ }).first();
  await expect(slot, "needs a free slot today (run before 21:00)").toBeVisible();
  await slot.click();
  await book.getByLabel("Patient name").fill("Mask Sample");
  await book.getByLabel(t("en", "phoneLabel")).fill(phone);
  await book.getByRole("button", { name: "Get my token" }).click();
  await expect(page).toHaveURL(/\/token\/G-\d+$/);
  const code = page.url().split("/").pop()!;
  await expect(page.getByRole("heading", { level: 1 })).toContainText(code);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(code);
  expect(await page.content()).not.toContain(phone);
  expect(await (await page.request.get(`/api/token/${code}`)).text()).not.toContain(phone);
  const agent = await page.request.post("/api/agent", { data: { messages: [{ role: "user", text: `status of ${code}, my phone ${phone}` }], lang: "en" } });
  expect(await agent.text()).not.toContain(phone);
  await staffLogin(page);
  await expect(page.getByText(`...3210`).first()).toBeVisible();
  expect(await page.content()).not.toContain(phone);
  expect(await (await page.request.get("/api/staff/overview")).text()).not.toContain(phone);
});

test("AC-19c two devices each get their own assistant limit (laptop server, qm_device cookie)", async ({ browser, baseURL }, info) => {
  test.skip(!["chrome-phone", "safari-iphone"].includes(info.project.name), "two projects are enough");
  const send = async (ctx: import("@playwright/test").BrowserContext, text: string) =>
    (await ctx.request.post(`${baseURL}/api/agent`, { data: { messages: [{ role: "user", text }], lang: "en" } })).status();
  const a = await browser.newContext({ extraHTTPHeaders: {} });
  const b = await browser.newContext({ extraHTTPHeaders: {} });
  await (await a.newPage()).goto(`${baseURL}/`);
  await (await b.newPage()).goto(`${baseURL}/`);
  for (let i = 0; i < 8; i++) expect(await send(a, `hello ${i}`)).toBe(503); // offline (no key), not limited
  expect(await send(a, "one more")).toBe(429); // device A is over its 8 a minute
  expect(await send(b, "hello from B")).toBe(503); // device B still has its own count
  await a.close();
  await b.close();
});
