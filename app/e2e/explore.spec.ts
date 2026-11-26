import { test, expect } from "./helpers";

for (const path of ["/", "/token/E-1", "/queue", "/staff", "/nope-404"]) {
  test(`EXP no sideways scroll and a clean console on ${path}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    const res = await page.goto(path);
    if (path === "/nope-404") expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    // compare with the visual viewport: on mobile Chrome a too-wide page grows innerWidth too
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - (window.visualViewport?.width ?? window.innerWidth));
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    expect(errors.filter((e) => !(path === "/nope-404" && /404/.test(e)))).toEqual([]);
  });
}

test("EXP keyboard only: skip link, language, form step 1 -> 2 -> 3 with visible focus", async ({ page }, info) => {
  test.skip(info.project.name.includes("iphone") || info.project.name === "chrome-phone", "keyboard check on desktop projects");
  // Safari moves Tab only between form controls unless the user turns on "Press Tab to highlight
  // each item"; Option+Tab reaches links, so WebKit uses it here.
  const tab = info.project.name.startsWith("safari") ? "Alt+Tab" : "Tab";
  await page.goto("/book");
  await page.keyboard.press(tab);
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  // tab until a department button in the form has focus
  const deptBtn = page.locator("#book").getByRole("button", { name: /ENT/ });
  for (let i = 0; i < 40 && !(await deptBtn.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press(tab);
  await expect(deptBtn).toBeFocused();
  const outline = await deptBtn.evaluate((el) => getComputedStyle(el).outlineStyle + " " + getComputedStyle(el).outlineWidth);
  expect(outline).not.toMatch(/^none/);
  await page.keyboard.press("Enter");
  await expect(page.locator("#book").getByRole("heading", { name: "When do you want to come?" })).toBeFocused();
  // day radios are one tab stop (Tomorrow via arrow key), then the first free slot
  await page.keyboard.press(tab);
  expect(await page.evaluate(() => (document.activeElement as HTMLInputElement)?.type)).toBe("radio");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#book").getByRole("button", { name: /left/ }).first()).toBeVisible();
  await page.keyboard.press(tab);
  expect(await page.evaluate(() => document.activeElement?.tagName + " " + document.activeElement?.getAttribute("aria-label"))).toMatch(/BUTTON .*left/);
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Patient name")).toBeVisible();
  await expect(page.locator("#book").getByRole("heading", { name: "Your name and phone" })).toBeFocused();
});

test("EXP form step 2 (day chips) causes no sideways scroll on a phone", async ({ page }, info) => {
  test.skip(!/phone|iphone/.test(info.project.name), "phone widths only");
  await page.goto("/book");
  await page.locator("#book").getByRole("button", { name: /ENT/ }).click();
  await expect(page.locator("#book").getByText("Tomorrow", { exact: true })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - (window.visualViewport?.width ?? window.innerWidth));
  expect(overflow, "page wider than the phone at form step 2").toBeLessThanOrEqual(0);
});
