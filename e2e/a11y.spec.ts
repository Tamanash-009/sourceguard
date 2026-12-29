import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const SERIOUS = ["serious", "critical"] as const;

async function scan(page: import("@playwright/test").Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const serious = results.violations.filter((violation) =>
    SERIOUS.includes(violation.impact as (typeof SERIOUS)[number]),
  );
  if (serious.length > 0) {
    console.log(
      `${label}: ${serious.map((violation) => `${violation.id} (${violation.nodes.length})`).join(", ")}`,
    );
  }
  expect(serious, `${label} serious or critical axe violations`).toEqual([]);
}

test("landing page has no serious accessibility violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "No reviews yet" })).toBeVisible();
  await scan(page, "dashboard");
});

test("workspace has no serious accessibility violations", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Open the sample review/i }).first().click();
  await page.getByRole("link", { name: "Open review" }).click();
  await expect(page.getByRole("meter")).toBeVisible();
  await scan(page, "workspace");
});

test("the claim dialog has no serious accessibility violations", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Open the sample review/i }).first().click();
  await page.getByRole("link", { name: "Open review" }).click();
  await page.locator(".claim").first().getByRole("button", { name: /Review claim/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await scan(page, "claim dialog");
});

test("the report has no serious accessibility violations", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Open the sample review/i }).first().click();
  await page.getByRole("link", { name: "Open review" }).click();
  await page.getByRole("link", { name: "Open report" }).click();
  await expect(page.getByText(/did not open a single link/i)).toBeVisible();
  await scan(page, "report");
});

test("the method page has no serious accessibility violations", async ({ page }) => {
  await page.goto("/method/");
  await scan(page, "method");
});
