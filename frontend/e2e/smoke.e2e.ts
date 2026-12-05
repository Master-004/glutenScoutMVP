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

// A tiny red PNG, standing in for a phone photo.
const PHOTO = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");

test("a review photo shows on the meal, survives a reload and goes when the review is deleted", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Celiac" }).click();
  await page.goto("/meals/1");
  await page.getByRole("button", { name: "Add a photo" }).click();
  const form = page.getByRole("dialog");
  await form.locator('input[type="file"]').setInputFiles({ name: "meal.png", mimeType: "image/png", buffer: PHOTO });
  await expect(form.getByAltText("The photo you picked")).toBeVisible();
  await form.getByText("5 stars").click();
  await form.getByLabel("Your review").fill("Here's what it looked like.");
  await form.getByRole("button", { name: "Post review" }).click();

  await expect(page.getByAltText(/^Your photo of /)).toBeVisible();
  await expect(page.getByAltText("Photo from Anonymous's review")).toBeVisible();
  await page.reload();
  await expect(page.getByAltText(/^Your photo of /)).toBeVisible();

  // Editing the text keeps the photo.
  await page.getByRole("button", { name: "Edit your review" }).click();
  const edit = page.getByRole("dialog", { name: /^Edit your review/ });
  await expect(edit.getByAltText("The photo you picked")).toBeVisible();
  await edit.getByLabel("Your review").fill("Here's what it looked like, edited.");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByAltText("Photo from Anonymous's review")).toBeVisible();

  await page.getByRole("navigation").getByText("My Meals").click();
  await page.getByRole("button", { name: /Delete review/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Yes, delete" }).click();
  await page.goto("/meals/1");
  await expect(page.getByAltText(/^Example image of /)).toBeVisible();
});

test("the Dashboard shows top-rated meals by kind of food", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Celiac" }).click();
  await expect(page.getByRole("heading", { name: /^Top-rated in / })).toHaveCount(0);
  await page.getByLabel("Your city").selectOption({ index: 1 });

  await expect(page.getByRole("heading", { name: /^Top-rated in / })).toBeVisible();
  await page.getByRole("group", { name: "Kind of food" }).getByRole("button", { name: "Salads" }).click();
  const list = page.getByRole("list", { name: "Top-rated salads" });
  await list.getByRole("link").first().click();
  await expect(page).toHaveURL(/\/meals\/\d+/);
});

test("a diner can edit their own review, and it says it was edited", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Celiac" }).click();
  await page.goto("/meals/1");
  await page.getByRole("button", { name: "Write a review" }).click();
  const form = page.getByRole("dialog");
  await form.getByText("3 stars").click();
  await form.getByLabel("Your review").fill("Good crust.");
  await form.getByRole("button", { name: "Post review" }).click();

  // Other diners' reviews can't be edited.
  await expect(page.getByRole("button", { name: "Edit your review" })).toHaveCount(1);
  await page.getByRole("button", { name: "Edit your review" }).click();
  const edit = page.getByRole("dialog", { name: /^Edit your review/ });
  await expect(edit.getByLabel("Your review")).toHaveValue("Good crust.");
  await edit.getByText("5 stars").click();
  await edit.getByLabel("Your review").fill("Great crust, and they changed gloves.");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Great crust, and they changed gloves.")).toBeVisible();
  await expect(page.getByText("· Edited")).toBeVisible();

  // The same review can be edited from My Meals.
  await page.getByRole("navigation").getByText("My Meals").click();
  await page.getByRole("button", { name: /^Edit your review of / }).click();
  await expect(page.getByRole("dialog", { name: /^Edit your review/ }).getByLabel("Your review")).toHaveValue("Great crust, and they changed gloves.");
});
