import type { Page } from "@playwright/test";
import { test, expect, t, dept, staffLogin, staffCard, walkin, projectDept, PIN } from "./helpers";

// Queue-moving checks. Serial, and each browser project works on its own department.
test.describe.configure({ mode: "serial" });
test.use({ video: "on" });

const pos = (n: number) => (n === 0 ? t("en", "noOneBefore") : n === 1 ? t("en", "peopleBeforeOne") : t("en", "peopleBefore", { n }));

async function tokenApi(page: Page, code: string) {
  const res = await page.request.get(`/api/token/${code}`);
  return (await res.json()).token as { position: number; estWaitMin: number; status: string; room: string };
}

test.describe("staff + live token page", () => {

  test("journey + AC-09 token page updates without reload when staff press Call next", async ({ page, context }, info) => {
    const d = projectDept(info);
    await staffLogin(page);
    const code = await walkin(page, d.id, "Live Update Sample");
    const before = await tokenApi(page, code);
    expect(before.position).toBeGreaterThan(1);
    const avg = before.estWaitMin / before.position;

    const tokenTab = await context.newPage();
    await tokenTab.goto(`/token/${code}`);
    await expect(tokenTab.getByText(pos(before.position))).toBeVisible();
    await expect(tokenTab.getByText(t("en", "aboutMin", { n: before.estWaitMin }))).toBeVisible();

    await page.bringToFront();
    await staffCard(page, d.prefix).getByRole("button", { name: "Call next" }).click();
    await tokenTab.bringToFront();
    await expect(tokenTab.getByText(pos(before.position - 1))).toBeVisible({ timeout: 10_000 });
    await expect(tokenTab.getByText(t("en", "aboutMin", { n: (before.position - 1) * avg }))).toBeVisible();

    const q = await (await page.request.get(`/api/queue?dept=${d.id}`)).json();
    await tokenTab.goto("/queue");
    await expect(tokenTab.getByRole("main")).toContainText(q.nowServing);
  });

  test("AC-10 'Your turn is near' at 3 or fewer, then 'Your turn now' with the room", async ({ page, context }, info) => {
    const d = projectDept(info);
    await staffLogin(page);
    const code = await walkin(page, d.id, "Near Turn Sample");
    const tokenTab = await context.newPage();
    await tokenTab.goto(`/token/${code}`);
    let tk = await tokenApi(page, code);
    const card = staffCard(page, d.prefix);
    while (tk.position > 3) {
      await card.getByRole("button", { name: "Call next" }).click();
      await expect.poll(async () => (await tokenApi(page, code)).position).toBe(tk.position - 1);
      tk = await tokenApi(page, code);
    }
    await expect(tokenTab.getByText(t("en", "nearTurn", { room: tk.room }))).toBeVisible({ timeout: 10_000 });
    while (tk.status !== "serving") {
      await card.getByRole("button", { name: "Call next" }).click();
      const prev = tk.position;
      await expect.poll(async () => (await tokenApi(page, code)).position).toBeLessThan(prev);
      tk = await tokenApi(page, code);
    }
    await expect(tokenTab.getByText(t("en", "yourTurn", { room: tk.room }))).toBeVisible({ timeout: 10_000 });
  });

  test("AC-13 walk-in appears; Skip shows 'turn passed'; Done clears Now serving", async ({ page, context }, info) => {
    const d = projectDept(info);
    await staffLogin(page);
    const card = staffCard(page, d.prefix);
    await page.getByLabel("Patient name").fill("Walkin Sample");
    await page.getByLabel("Department").selectOption(d.id);
    await page.getByRole("button", { name: "Add walk-in" }).click();
    const notice = page.getByRole("status").filter({ hasText: /Walk-in token .+ added/ });
    await expect(notice).toBeVisible();
    const code = (await notice.textContent())!.match(/[A-Z]-\d+/)![0];
    const row = card.getByRole("listitem").filter({ hasText: code });
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Skip" }).click();
    const tab = await context.newPage();
    await tab.goto(`/token/${code}`);
    await expect(tab.getByText(t("en", "statusSkipped"))).toBeVisible();
    // Done on the serving token
    const serving = (await (await page.request.get(`/api/queue?dept=${d.id}`)).json()).nowServing as string | null;
    if (!serving) await card.getByRole("button", { name: "Call next" }).click();
    const now = (await (await page.request.get(`/api/queue?dept=${d.id}`)).json()).nowServing as string;
    await page.bringToFront();
    await card.getByRole("button", { name: "Done" }).first().click();
    await expect.poll(async () => (await (await page.request.get(`/api/queue?dept=${d.id}`)).json()).nowServing).not.toBe(now);
    await expect(card.getByText(t("en", "nobodyServing"))).toBeVisible();
  });

  test("AC-14 Priority jumps the queue and the priority token page says 'Your turn now'", async ({ page, context }, info) => {
    const d = projectDept(info);
    await staffLogin(page);
    const a = await walkin(page, d.id, "Priority A Sample");
    const b = await walkin(page, d.id, "Priority B Sample");
    const card = staffCard(page, d.prefix);
    await card.getByRole("listitem").filter({ hasText: b }).getByRole("button", { name: "Priority" }).click();
    await expect(card.getByRole("listitem").filter({ hasText: b }).getByRole("button", { name: "Priority" })).toHaveCount(0);
    await card.getByRole("button", { name: "Call next" }).click();
    await expect.poll(async () => (await tokenApi(page, b)).status).toBe("serving");
    expect((await tokenApi(page, a)).status).toBe("waiting");
    const tab = await context.newPage();
    await tab.goto(`/token/${b}`);
    await expect(tab.getByText(t("en", "yourTurn", { room: (await tokenApi(page, b)).room }))).toBeVisible();
  });

  test("AC-15 Pause shows 'Doctor on a short break' on token page and /queue; Resume removes it", async ({ page, context }, info) => {
    const d = projectDept(info);
    await staffLogin(page);
    const code = await walkin(page, d.id, "Pause Sample");
    const card = staffCard(page, d.prefix);
    await card.getByRole("button", { name: "Pause doctor" }).click();
    await expect(card.getByRole("button", { name: "Resume" })).toBeVisible();
    const tab = await context.newPage();
    await tab.goto(`/token/${code}`);
    await expect(tab.getByText(t("en", "paused"))).toBeVisible({ timeout: 10_000 });
    const board = await context.newPage();
    await board.goto("/queue");
    const boardCard = board.getByRole("main").locator("li, article, section").filter({ has: board.getByRole("heading", { level: 2, name: dept("en", d.prefix) }) }).last();
    await expect(boardCard).toContainText(t("en", "pausedShort"), { timeout: 10_000 });
    await page.bringToFront();
    await card.getByRole("button", { name: "Resume" }).click();
    await expect(tab.getByText(t("en", "paused"))).toHaveCount(0, { timeout: 10_000 });
    await expect(boardCard).not.toContainText(t("en", "pausedShort"), { timeout: 10_000 });
  });
});

test.describe("staff access", () => {
  test("AC-12 signed out sees only a PIN field; API refuses without cookie; right PIN shows every queue", async ({ page }, info) => {
    await page.goto("/staff");
    await expect(page.getByLabel("Staff PIN")).toBeVisible();
    await expect(page.getByRole("button", { name: "Call next" })).toHaveCount(0);
    await expect(page.getByText(/Sample Patient/)).toHaveCount(0);
    const api = await page.request.post("/api/staff/next", { data: { dept: "ENT" } });
    expect(api.status()).toBe(401);
    // a wrong PIN shows an error (only on two projects, to stay far below the global 10-wrong lockout)
    if (["chrome-desktop", "safari-iphone"].includes(info.project.name)) {
      await page.getByLabel("Staff PIN").fill("0000");
      await page.getByRole("button", { name: "Sign in" }).click();
      await expect(page.getByText(/Wrong PIN/)).toBeVisible();
    }
    await page.getByLabel("Staff PIN").fill(PIN);
    await page.getByRole("button", { name: "Sign in" }).click();
    for (const p of ["G", "E", "O", "P", "Y"]) await expect(page.getByRole("heading", { level: 2, name: dept("en", p) })).toBeVisible();
  });

  test("AC-19 (staff) too many PIN attempts gives a friendly wait message", async ({ page, context }, info) => {
    test.skip(info.project.name !== "chrome-desktop", "one project is enough; uses the correct PIN so no lockout");
    await page.goto("/staff"); // first visit hands out the qm_device cookie (the per-visitor limit key)
    for (let i = 0; i < 5; i++) {
      const r = await page.request.post("/api/staff/login", { data: { pin: PIN } });
      expect(r.status()).toBe(200);
    }
    // sign out by dropping only the staff cookie: the qm_device cookie is this visitor's limit key
    for (const c of await context.cookies()) if (c.name !== "qm_device") await context.clearCookies({ name: c.name });
    await page.goto("/staff");
    await page.getByLabel("Staff PIN").fill(PIN);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText(/wait a minute|Too many/i).first()).toBeVisible();
  });
});
