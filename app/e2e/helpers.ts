import { test as base, expect, type Page, type TestInfo } from "@playwright/test";
import { DICT, deptLabel, type Lang } from "../src/lib/i18n";

export { expect, DICT };
export const PIN = process.env.STAFF_PIN ?? "4321";

// One department per browser project, so queue-moving tests in parallel projects never touch the
// same queue (the store is shared by the one server).
const DEPT_BY_PROJECT: Record<string, { id: string; prefix: string }> = {
  "chrome-desktop": { id: "ENT", prefix: "E" },
  "chrome-phone": { id: "ORTHO", prefix: "O" },
  "safari-iphone": { id: "PAED", prefix: "P" },
  "safari-desktop": { id: "EYE", prefix: "Y" },
};

export function projectDept(info: TestInfo) {
  return DEPT_BY_PROJECT[info.project.name] ?? DEPT_BY_PROJECT["chrome-desktop"];
}

let ipCounter = 0;
type Fixtures = { lang: Lang | null };

export const test = base.extend<Fixtures>({
  lang: ["en", { option: true }],
  // A fake visitor IP per test (the server trusts it only with VERCEL=1), so rate limits are per test.
  extraHTTPHeaders: async ({}, provide, info) => {
    ipCounter += 1;
    const ip = `10.${info.workerIndex % 250}.${(info.repeatEachIndex + info.retry) % 250}.${(ipCounter % 250) + 1}`;
    await provide({ "x-forwarded-for": `${ip}${Math.floor(Math.random() * 1000)}`.slice(0, 40) });
  },
  page: async ({ page, lang }, provide) => {
    if (lang) await page.addInitScript((l) => { if (!window.localStorage.getItem("qm-lang")) window.localStorage.setItem("qm-lang", l); }, lang);
    await provide(page);
  },
});

export const t = (lang: Lang, key: keyof (typeof DICT)["en"], vars?: Record<string, string | number>) => {
  let s = DICT[lang][key];
  for (const [k, v] of Object.entries(vars ?? {})) s = s.replace(`{${k}}`, String(v));
  return s;
};

export const dept = (lang: Lang, prefix: string, name = "") => deptLabel(lang, prefix, name);

export function randomPhone(last4 = "") {
  const body = `9${Math.floor(Math.random() * 1e9).toString().padStart(9, "0")}`;
  return last4 ? body.slice(0, 6) + last4 : body;
}

export async function staffLogin(page: Page) {
  await page.goto("/staff");
  await page.getByLabel("Staff PIN").fill(PIN);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
}

/** The staff card for a department (listitem with its h2). */
export function staffCard(page: Page, prefix: string) {
  return page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 2, name: dept("en", prefix) }) });
}

/** Adds a walk-in through the staff API (page must be signed in). */
export async function walkin(page: Page, deptId: string, name: string, priority = false): Promise<string> {
  const res = await page.request.post("/api/staff/walkin", { data: { name, dept: deptId, priority } });
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()).token.code as string;
}

export async function openAgent(page: Page, lang: Lang = "en") {
  const box = page.getByRole("textbox", { name: DICT[lang].messageLabel });
  if (!(await box.isVisible())) {
    // desktop: floating "Open assistant"; phones (one entry since 328c92a): the hero button,
    // "Ask QueueMitra" without voice support or "Tap and speak" with it
    const entry = page
      .getByRole("button", { name: DICT[lang].openAssistant })
      .or(page.getByRole("button", { name: DICT[lang].agentTitle }))
      .or(page.getByRole("button", { name: DICT[lang].speakBtn }))
      .filter({ visible: true })
      .first();
    await entry.click();
  }
  await expect(box).toBeVisible();
  return box;
}

export async function deptIds(page: Page) {
  const res = await page.request.get("/api/hospital");
  return (await res.json()).departments as { id: string; prefix: string; name: string }[];
}
