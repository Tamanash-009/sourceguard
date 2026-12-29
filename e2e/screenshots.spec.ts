import { expect, test, type Page } from "@playwright/test";

const OUT = "screenshots";

async function dismissToast(page: Page) {
  const close = page.getByRole("button", { name: "Dismiss message" });
  if (await close.isVisible().catch(() => false)) {
    await close.click();
    await page.waitForTimeout(120);
  }
}

async function loadSample(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Open the sample review/i }).first().click();
  await page.getByRole("link", { name: "Open review" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: /Rooftop solar pilot/i })).toBeVisible();
}

test("capture the built app", async ({ page, context }) => {
  test.setTimeout(120_000); // thirteen screenshots, two viewport sizes, and an offline reload
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "No reviews yet" })).toBeVisible();
  await page.screenshot({ path: `${OUT}/01-dashboard-empty.png` });
  await dismissToast(page);

  await page.getByRole("button", { name: /Open the sample review/i }).first().click();
  await expect(page.getByRole("link", { name: "Open review" })).toBeVisible();
  await dismissToast(page);
  await page.screenshot({ path: `${OUT}/02-dashboard-sample.png` });

  await page.getByRole("link", { name: "Open review" }).click();
  await expect(page.getByRole("meter")).toBeVisible();
  await dismissToast(page);
  await page.screenshot({ path: `${OUT}/03-workspace-overview.png` });
  await page.screenshot({ path: `${OUT}/04-workspace-full.png`, fullPage: true });

  await page.locator(".claim", { hasText: "Battery storage paid back" }).getByRole("button", { name: /Review claim/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}/05-claim-dialog-conflict.png` });
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: /^No source/ }).click();
  await expect(page.locator(".claimlist > li")).toHaveCount(1);
  await page.screenshot({ path: `${OUT}/06-filter-no-source.png` });
  await page.getByRole("button", { name: /^All claims/ }).click();

  await page.getByRole("link", { name: "Open report" }).click();
  await expect(page.getByText(/did not open a single link/i)).toBeVisible();
  await page.screenshot({ path: `${OUT}/07-report-summary.png` });
  await page.getByRole("heading", { name: "Conflicts to resolve" }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/08-report-conflicts.png` });

  await page.goto("/method/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("What SourceGuard does");
  await page.screenshot({ path: `${OUT}/09-method.png` });

  // Mobile
  const mobile = await context.newPage();
  await mobile.emulateMedia({ reducedMotion: "reduce" });
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.goto("/");
  await mobile.getByRole("button", { name: /Open the sample review/i }).first().click();
  await mobile.getByRole("link", { name: "Open review" }).first().click();
  await expect(mobile.getByRole("heading", { level: 1, name: /Rooftop solar pilot/i })).toBeVisible();
  await dismissToast(mobile);
  await mobile.screenshot({ path: `${OUT}/10-mobile-workspace.png` });
  await mobile.locator(".claim", { hasText: "Battery storage paid back" }).getByRole("button", { name: /Review claim/ }).click();
  await expect(mobile.getByRole("dialog")).toBeVisible();
  await mobile.waitForTimeout(250);
  await mobile.screenshot({ path: `${OUT}/11-mobile-claim-dialog.png` });
  await mobile.keyboard.press("Escape");
  await mobile.goto("/report/?p=" + new URL(mobile.url()).searchParams.get("p"));
  await expect(mobile.getByText(/did not open a single link/i)).toBeVisible();
  await mobile.screenshot({ path: `${OUT}/12-mobile-report.png` });

  // Offline reload, from the desktop page that has the service worker.
  await page.goto("/");
  await loadSample(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(async () => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 20_000 })
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: /Rooftop solar pilot/i })).toBeVisible();
  await page.screenshot({ path: `${OUT}/13-offline-reload.png` });
  await context.setOffline(false);
});
