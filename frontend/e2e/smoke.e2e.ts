import { expect, test } from "@playwright/test";

// The journey a first-time tester takes: start, pick a city, choose a cuisine,
// open a restaurant and check its kitchen safety. If this breaks, nobody can
// use the prototype, so it blocks the merge.
test("a new visitor can find a restaurant and check kitchen safety", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await page.getByRole("button", { name: "Celiac" }).click();

  await expect(page.getByRole("heading", { name: "Hi, I'm Scout." })).toBeVisible();
  await page.getByLabel("Your city").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Mexican" }).click();

  await expect(page).toHaveURL(/\/search\?tile=mexican/);
  await expect(page.getByRole("heading", { name: /\d+ restaurants? in / })).toBeVisible();
  await page.locator(".restaurant-row").first().click();

  await expect(page).toHaveURL(/\/restaurants\/\d+/);
  await page.getByRole("button", { name: /Check kitchen safety/ }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  // Each practice opens to show who reported it.
  await sheet.locator(".practice-item summary").first().click();
  await expect(sheet.locator(".evidence-entry").first()).toBeVisible();
  await expect(sheet.getByRole("link", { name: /^Call / })).toBeVisible();
  await sheet.getByRole("button", { name: "OK" }).click();
  await expect(sheet).toBeHidden();

  expect(errors).toEqual([]);
});

test("an unknown address shows a page, not a blank screen", async ({ page }) => {
  await page.goto("/no-such-page");
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("navigation").getByText("Search")).toBeVisible();
});

test("a saved meal shows up in My Meals and can be removed after a yes/no check", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Celiac" }).click();
  await page.goto("/meals/1");
  const mealName = await page.getByRole("heading", { level: 1 }).innerText();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeVisible();

  await page.getByRole("navigation").getByText("My Meals").click();
  await expect(page).toHaveURL(/\/my-meals/);
  await expect(page.getByRole("link", { name: new RegExp(mealName) })).toBeVisible();

  await page.getByRole("button", { name: `Remove ${mealName}` }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "No, keep it" }).click();
  await expect(page.getByRole("link", { name: new RegExp(mealName) })).toBeVisible();

  await page.getByRole("button", { name: `Remove ${mealName}` }).click();
  await dialog.getByRole("button", { name: "Yes, remove" }).click();
  await expect(page.getByText(`Removed ${mealName}.`)).toBeVisible();
  await expect(page.getByText("No saved meals yet.", { exact: false })).toBeVisible();
});

test("posting a first review earns a badge that stays visible", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Celiac" }).click();
  await page.goto("/meals/1");
  await page.getByRole("button", { name: "Write a review" }).click();
  const form = page.getByRole("dialog");
  await form.getByText("4 stars").click();
  await form.getByLabel("Your review").fill("Crisp crust and the staff knew the GF routine.");
  await form.getByRole("button", { name: "Post review" }).click();
  await expect(page.getByRole("status").getByText("First review")).toBeVisible();

  await page.getByRole("navigation").getByText("Dashboard").click();
  await expect(page.getByRole("link", { name: /Your badges: First review/ })).toBeVisible();
  await page.getByRole("navigation").getByText("Profile").click();
  await expect(page.getByText("Write 2 more reviews")).toBeVisible();
});
