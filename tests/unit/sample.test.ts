import { describe, expect, it } from "vitest";
import { createSampleProject } from "@/domain/sample";
import { summarize } from "@/domain/analysis";

const NOW = "2026-03-14T09:30:00.000Z";

describe("the sample review", () => {
  it("is labelled as a sample and names invented organisations only", async () => {
    const project = await createSampleProject({ now: NOW, hash: async () => "a".repeat(64) });
    expect(project.sample).toBe(true);
    expect(project.title).toMatch(/sample/i);
    const text = JSON.stringify(project);
    expect(text).toContain("synthetic");
    expect(text).toMatch(/example\.org/);
    // Nothing in the sample may point at a real domain.
    const urls = project.sources.map((source) => source.url).filter(Boolean);
    for (const url of urls) {
      expect(new URL(url).hostname.endsWith("example.org")).toBe(true);
    }
  });

  it("shows every flag state a reviewer will meet", async () => {
    const project = await createSampleProject({ now: NOW, hash: async () => "a".repeat(64) });
    const { summary, analyses } = summarize(project, Date.parse(NOW));
    expect(project.claims.length).toBeGreaterThanOrEqual(8);
    expect(summary.noSource).toBeGreaterThan(0);
    expect(summary.conflicts).toBeGreaterThanOrEqual(2);
    expect(summary.evidenceMissing).toBeGreaterThan(0);
    expect(summary.unclearOnly).toBeGreaterThan(0);
    expect(summary.contradictedOnly).toBeGreaterThan(0);
    expect(summary.byStatus.accepted).toBeGreaterThan(0);
    expect(summary.byStatus.cannot_verify).toBeGreaterThan(0);
    expect(analyses.some((analysis) => analysis.attachmentCount > 0)).toBe(true);
  });

  it("records the hash it was given for the attached capture", async () => {
    const project = await createSampleProject({ now: NOW, hash: async () => "b".repeat(64) });
    const attachment = project.sources.flatMap((source) => source.attachments)[0];
    expect(attachment?.sha256).toBe("b".repeat(64));
    expect(attachment?.synthetic).toBe(true);
  });

  it("is deterministic apart from generated ids", async () => {
    const a = await createSampleProject({ now: NOW, hash: async () => "a".repeat(64) });
    const b = await createSampleProject({ now: NOW, hash: async () => "a".repeat(64) });
    expect(a.claims.map((claim) => claim.text)).toEqual(b.claims.map((claim) => claim.text));
    expect(a.sources.map((source) => source.title)).toEqual(b.sources.map((source) => source.title));
  });
});
