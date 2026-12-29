import { describe, expect, it } from "vitest";
import { buildReport, reportFileName, toCsv, toJson, toMarkdown } from "@/domain/report";
import { createSampleProject } from "@/domain/sample";
import type { Project } from "@/domain/types";

const NOW = "2026-03-14T09:30:00.000Z";

async function sample(): Promise<Project> {
  return createSampleProject({ now: NOW, hash: async () => "f".repeat(64) });
}

describe("buildReport", () => {
  it("numbers claims and separates conflicts and evidence gaps", async () => {
    const project = await sample();
    const model = buildReport(project, NOW);
    expect(model.rows).toHaveLength(project.claims.length);
    expect(model.rows[0]?.index).toBe(1);
    expect(model.conflicts.length).toBeGreaterThan(0);
    expect(model.noEvidence.length).toBeGreaterThan(0);
  });

  it("carries the limits that say what the tool cannot do", async () => {
    const model = buildReport(await sample(), NOW);
    const joined = model.limits.join(" ");
    expect(joined).toMatch(/does not open/i);
    expect(joined).toMatch(/does not decide/i);
    expect(model.limits.length).toBeGreaterThanOrEqual(5);
  });
});

describe("toMarkdown", () => {
  it("states the record is not a verification", async () => {
    const markdown = toMarkdown(buildReport(await sample(), NOW));
    expect(markdown).toContain("## What this report does not establish");
    expect(markdown).toContain("It records and exposes; it does not verify.");
    expect(markdown).toContain("Backed means a reviewer recorded evidence. It does not mean the claim is true.");
  });

  it("lists every claim and every conflict", async () => {
    const project = await sample();
    const model = buildReport(project, NOW);
    const markdown = toMarkdown(model);
    for (const claim of project.claims) {
      expect(markdown).toContain(claim.text.replace(/\|/g, "\\|"));
    }
    expect(markdown).toContain("## Conflicts to resolve");
    expect(markdown).toContain("No reviewer decision recorded.");
  });

  it("never claims a source was verified or fetched", async () => {
    const markdown = toMarkdown(buildReport(await sample(), NOW)).toLowerCase();
    expect(markdown).not.toContain("verified source");
    expect(markdown).not.toContain("fact-checked");
    expect(markdown).not.toContain("source confirmed");
  });
});

describe("toCsv", () => {
  it("escapes quotes, commas and newlines", async () => {
    const project = await sample();
    project.claims[0]!.text = 'A claim with a comma, a "quote" and\nan awkward newline.';
    const csv = toCsv(buildReport(project, NOW));
    expect(csv).toContain('"A claim with a comma, a ""quote"" and an awkward newline."');
    expect(csv.split("\n")[0]).toContain("claim_number,claim,section");
  });

  it("neutralises cells that a spreadsheet would treat as a formula", async () => {
    const project = await sample();
    project.claims[1]!.resolution = "=SUM(A1:A9)";
    const csv = toCsv(buildReport(project, NOW));
    expect(csv).toContain("'=SUM(A1:A9)");
    expect(csv).not.toContain(",=SUM(");
  });
});

describe("toJson and file naming", () => {
  it("round-trips the project as JSON", async () => {
    const project = await sample();
    const parsed = JSON.parse(toJson(project)) as Project;
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.claims).toHaveLength(project.claims.length);
  });

  it("builds a dated, readable file name", async () => {
    const project = await sample();
    expect(reportFileName(project, "md", NOW)).toMatch(/^rooftop-solar-pilot-claim-review-sample-evidence-2026-03-14\.md$/);
  });
});

describe("export hostile inputs", () => {
  it("neutralizes whitespace-prefixed spreadsheet formulas", async () => {
    const project = await sample(); project.claims[0]!.resolution = "   =1+1";
    expect(toCsv(buildReport(project,NOW))).toContain("'   =1+1");
  });
  it("escapes attachment-like Markdown and active HTML in the report", async () => {
    const project=await sample();
    project.claims[0]!.text = "![tracker](https://example.invalid/pixel) <img src=x>";
    const markdown=toMarkdown(buildReport(project,NOW));
    expect(markdown).not.toContain("<img src=x>");
    expect(markdown).toContain("&lt;img src=x&gt;");
    expect(markdown).not.toContain("![tracker]");
  });
});
