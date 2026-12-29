import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function loadSample(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Open the sample review/i }).first().click();
  await expect(page.getByText("Rooftop solar pilot", { exact: false }).first()).toBeVisible();
  await page.getByRole("link", { name: "Open review" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: /Rooftop solar pilot/i })).toBeVisible();
}

test("landing page explains the tool and shows an empty state", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Every claim, the source behind it");
  await expect(page.getByRole("heading", { name: "No reviews yet" })).toBeVisible();
  await expect(page.getByText(/It does not open, fetch, screenshot or archive a link/i)).toBeVisible();
  await expect(page.getByRole("meter")).toHaveCount(0);
});

test("sample review loads with counts, flags and a source library", async ({ page }) => {
  await loadSample(page);
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", /^\d+$/);
  await expect(page.getByRole("heading", { name: "Source library" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Review trail" })).toBeVisible();
  await expect(page.locator(".claimlist > li")).toHaveCount(8);
});

test("a new claim with no source is flagged, and attaching evidence clears the flag", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start a review" }).first().click();
  await page.getByLabel("Review name").fill("Board minutes check");
  await page.getByLabel("Document being checked").fill("Minutes draft 3");
  await page.getByRole("button", { name: "Create review" }).click();

  await page.getByRole("button", { name: "Add the first claim" }).click();
  await page.locator("#claim-text").fill("The committee approved the budget in March.");
  await page.getByRole("dialog").getByRole("button", { name: "Add claim" }).click();

  const row = page.locator(".claimlist > li").first();
  await expect(row.getByText("No source", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Add source" }).click();
  await page.getByLabel(/^Title/).fill("Committee minutes, 4 March");
  await page.getByLabel(/URL, if it has one/).fill("https://example.org/minutes");
  await page.getByRole("dialog").getByRole("button", { name: "Add source" }).click();
  await expect(page.locator(".sourcelist__title", { hasText: "Committee minutes, 4 March" })).toBeVisible();

  await row.getByRole("button", { name: /Review claim/ }).click();
  await page.getByLabel("Link a source").selectOption({ label: "Committee minutes, 4 March" });
  await page.getByRole("button", { name: "Link source" }).click();
  await page.getByLabel("Quote from the source").fill("The budget was approved by 7 votes to 2.");
  await page.getByRole("dialog").getByRole("button", { name: "Save claim" }).click();

  await expect(page.locator(".claimlist > li").first().getByText("Source and evidence recorded")).toBeVisible();
  await expect(page.locator(".claimlist > li").first().getByText("No source", { exact: true })).toHaveCount(0);
});

test("two sources that disagree raise a conflict, and the report shows it", async ({ page }) => {
  await loadSample(page);
  const conflictClaim = page.locator(".claim", { hasText: "Battery storage paid back" });
  await expect(conflictClaim.getByText("Sources conflict")).toBeVisible();

  await conflictClaim.getByRole("button", { name: /Review claim/ }).click();
  await expect(page.getByText(/These sources conflict/)).toBeVisible();
  await page.getByLabel("Reviewer decision").fill("Cut the four-year figure; report the audit's seven years.");
  await page.getByRole("dialog").getByRole("button", { name: "Save claim" }).click();

  await page.getByRole("link", { name: "Open report" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Rooftop solar pilot/i })).toBeVisible();
  await expect(page.getByText(/did not open a single link/i)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Conflicts to resolve" })).toBeVisible();
  await expect(page.getByText(/Cut the four-year figure/).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "What this report does not establish" })).toBeVisible();
});

test("the report exports a Markdown file that carries the limits", async ({ page }) => {
  await loadSample(page);
  await page.getByRole("link", { name: "Open report" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Markdown" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/evidence-\d{4}-\d{2}-\d{2}\.md$/);
  const path = await download.path();
  expect(path).toBeTruthy();
  const text = await readFile(path as string, "utf8");
  expect(text).toContain("## What this report does not establish");
  expect(text).toContain("It records and exposes; it does not verify.");
  expect(text).toContain("| # | Claim | Review | S / C / U | Evidence | Flags |");
});

test("the app still works offline after the first visit", async ({ page, context }) => {
  await loadSample(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(async () => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 20_000 })
    .toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: /Rooftop solar pilot/i })).toBeVisible();
  await expect(page.locator(".claimlist > li")).toHaveCount(8);
  await context.setOffline(false);
});

test("the workspace fits a phone screen without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loadSample(page);
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
  await expect(page.locator(".stickybar")).toBeVisible();
});

test("dialogs are keyboard operable and return focus", async ({ page }) => {
  await loadSample(page);
  const trigger = page.locator(".claim").first().getByRole("button", { name: /Review claim/ });
  await trigger.focus();
  await trigger.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("filters narrow the list and an empty result explains itself", async ({ page }) => {
  await loadSample(page);
  await page.getByRole("button", { name: /^Conflict/ }).click();
  await expect(page.locator(".claimlist > li")).toHaveCount(2);
  await page.getByLabel("Search claims").fill("zzzz-no-such-claim");
  await expect(page.getByRole("heading", { name: "Nothing matches this filter" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.locator(".claimlist > li")).toHaveCount(8);
});

test("a duplicate imported project navigates to its independent copy and omits tracking previews", async ({page}) => {
  const requests: string[]=[];
  page.on("request",r=>requests.push(r.url()));
  await page.goto("/");
  const incoming={
    schemaVersion:1,id:"review_copy",title:"Synthetic import",claims:[{id:"c1",text:"Synthetic claim",links:[{id:"l1",sourceId:"s1",relation:"supports",quote:"Evidence"}]}],
    sources:[{id:"s1",title:"Source",attachments:[{id:"att1",fileName:"image",preview:"https://example.invalid/track.png"}]}]
  };
  const file={name:"synthetic.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(incoming))};
  await page.locator("#import-project").setInputFiles(file);
  await page.waitForURL(/workspace/);
  await expect(page.getByRole("heading",{level:1,name:"Synthetic import"})).toBeVisible();
  const firstUrl=page.url();
  await page.locator(".breadcrumb").getByRole("link",{name:"Reviews"}).click();
  await page.locator("#import-project").setInputFiles(file);
  await page.waitForURL(/workspace/);
  await expect(page.getByRole("heading",{level:1,name:"Synthetic import"})).toBeVisible();
  expect(page.url()).not.toBe(firstUrl);
  await page.getByRole("button",{name:/Review claim/}).first().click();
  await expect(page.getByText("image",{exact:true})).toBeVisible();
  expect(requests.some(url=>url.includes("example.invalid"))).toBe(false);
});
test("first visit controls a subsequent offline report navigation",async({page,context})=>{
  await page.goto("/");
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),{timeout:20000}).toBe(true);
  await context.setOffline(true);
  await page.goto("/report/?p=missing");
  await expect(page.getByText("No review to report on")).toBeVisible();
  await context.setOffline(false);
});

test("source files are hashed and actual CSV/JSON exports agree", async ({ page }) => {
  await loadSample(page);
  const bytes = Buffer.from("synthetic evidence only");
  await page.getByRole("button",{name:"Add source"}).click();
  await page.getByLabel(/^Title/).fill("Synthetic hash-check");
  await page.locator("#source-attach").setInputFiles({ name:"evidence.txt", mimeType:"text/plain", buffer:bytes });
  await expect(page.getByText("evidence.txt",{exact:true})).toBeVisible();
  await page.getByRole("dialog").getByRole("button",{name:"Add source"}).click();
  await page.getByRole("link",{name:"Open report"}).click();
  const csvDownload=page.waitForEvent("download");
  await page.getByRole("button",{name:"CSV",exact:true}).click();
  const csv=await csvDownload;
  const csvText=await readFile((await csv.path())!,"utf8");
  expect(csvText).toContain("claim_number,claim,section");
  expect(csvText).toContain("Battery storage paid back");
  const jsonDownload=page.waitForEvent("download");
  await page.getByRole("button",{name:"Project JSON"}).click();
  const jsonFile=await jsonDownload;
  const json=JSON.parse(await readFile((await jsonFile.path())!,"utf8"));
  const attachment=json.sources.find((source:{title:string})=>source.title==="Synthetic hash-check").attachments[0];
  const {createHash}=await import("node:crypto");
  expect(attachment.sha256).toBe(createHash("sha256").update(bytes).digest("hex"));
  expect(attachment.byteSize).toBe(bytes.length);
  expect(json.claims).toHaveLength(8);
});
