import { expect, test } from "@playwright/test";

// Milestone e2e (spec: "the colleges list loads and a college page opens").
// Requires the local Supabase stack with seed data (CI provides it).

test("colleges list loads with seeded data", async ({ page }) => {
  await page.goto("/colleges");
  await expect(page.getByRole("heading", { name: "Colleges" })).toBeVisible();
  // Seeded colleges render as cards linking to their pages
  const firstCard = page.locator("a[href^='/c/']").first();
  await expect(firstCard).toBeVisible();
});

test("a college page opens from the list", async ({ page }) => {
  await page.goto("/colleges");
  const firstCard = page.locator("a[href^='/c/']").first();
  const collegeName = await firstCard.locator("h3").innerText();
  await firstCard.click();
  await expect(page.getByRole("heading", { name: collegeName })).toBeVisible();
  await expect(page.getByText("Overview")).toBeVisible();
  // Rule 5 surfaces honestly either way: a rating, or the hidden notice
  await expect(
    page.getByText(/Rating hidden|verified reviews/).first(),
  ).toBeVisible();
});

test("home page shows the feeds", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Trending colleges" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Latest reviews & questions" }),
  ).toBeVisible();
});

test("desktop sidebar shows the primary sections", async ({ page }) => {
  test.skip(
    (page.viewportSize()?.width ?? 0) < 1024,
    "desktop rail is ≥lg only",
  );
  await page.goto("/");
  await expect(page.getByRole("link", { name: "All colleges" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Questions" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Community" })).toBeVisible();
});

test("sidebar drawer opens on mobile", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1280) >= 1024, "mobile drawer only");
  await page.goto("/");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await expect(page.getByRole("link", { name: "All colleges" })).toBeVisible();
  // The backdrop's center is covered by the panel itself — use the X button.
  await page.getByTestId("sidebar-close").click();
  await expect(page.getByRole("link", { name: "Questions" })).toBeHidden();
});

test("college search narrows the directory", async ({ page }) => {
  await page.goto("/colleges?q=law");
  // Postgres full-text search over name/city/state: only NLU Delhi matches
  await expect(page.getByText("matching “law”")).toBeVisible();
  await expect(page.locator("a[href='/c/nlu-delhi']")).toBeVisible();
});
