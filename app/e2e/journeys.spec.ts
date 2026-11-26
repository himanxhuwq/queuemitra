import { test, expect, t, dept, randomPhone, openAgent } from "./helpers";

// Journey walkthroughs as a first-time visitor, with video. (The third journey, "token page updates
// when staff press Call next", lives in staff.spec.ts so it runs serially on its own queue.)
test.use({ video: "on" });

test.describe("journeys", () => {
  test.use({ lang: null }); // fresh browser: the language chooser must show (lang is not a worker option)

  test("journey: Bengali visitor books with the 3-step form and lands on the token page", async ({ page }) => {
    await page.goto("/");
    // tap 1: language
    await page.getByRole("button", { name: /বাংলা/ }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "bn");
    // landing: the big "Book an appointment" button
    await page.locator('main a[href="/book"]').click();
    await expect(page).toHaveURL(/\/book$/);
    // tap 2: department (form step 1)
    const book = page.locator("#book");
    await book.getByRole("button", { name: new RegExp(dept("bn", "G")) }).click();
    await expect(book.getByRole("heading", { name: t("bn", "step2Title") })).toBeVisible();
    // tap 3: day (tomorrow, so the test doesn't depend on the clock), tap 4: earliest free time
    await book.getByText(t("bn", "tomorrow"), { exact: true }).click();
    await book.getByRole("button", { pressed: false, disabled: false }).filter({ hasText: /\d/ }).first().click();
    await expect(book.getByRole("heading", { name: t("bn", "step3Title") })).toBeVisible();
    // typing
    await book.getByLabel(t("bn", "nameLabel")).fill("Rupa Sample");
    await book.getByLabel(t("bn", "phoneLabel")).fill(randomPhone());
    // tap 5: get my token
    await book.getByRole("button", { name: t("bn", "getToken") }).click();
    await expect(page).toHaveURL(/\/token\/G-\d+$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/G-\d+/);
    await expect(page.getByText(t("bn", "yourToken")).first()).toBeVisible();
  });

  test("journey: 'chest pain' in the assistant shows the 112 emergency block", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /English/ }).click();
    await page.goto("/book");
    const box = await openAgent(page);
    await box.fill("I have chest pain");
    await page.getByRole("button", { name: "Send" }).click();
    const alert = page.getByRole("alert").filter({ hasText: t("en", "emergencyBanner") });
    await expect(alert).toBeVisible();
    await expect(alert.getByRole("link", { name: t("en", "call112") })).toHaveAttribute("href", "tel:112");
    await expect(page.getByText("book_appointment")).toHaveCount(0);
  });
});
