import { describe, expect, it } from "vitest";
import { analyzeClaim, STALE_AFTER_DAYS, summarize } from "@/domain/analysis";
import type { Claim, Link, Project, Source } from "@/domain/types";

const NOW = Date.parse("2026-03-14T00:00:00.000Z");

function source(overrides: Partial<Source> = {}): Source {
  return {
    id: "s1",
    title: "Report",
    url: "https://example.org/report",
    publisher: "Example",
    publishedOn: "2026-01-01",
    accessedOn: "2026-03-01",
    kind: "primary",
    note: "",
    attachments: [],
    ...overrides,
  };
}

function link(overrides: Partial<Link> = {}): Link {
  return {
    id: "l1",
    sourceId: "s1",
    relation: "supports",
    quote: "A quoted passage",
    locator: "",
    recordedAt: "2026-03-01T00:00:00.000Z",
    ...overrides,
  };
}

function claim(overrides: Partial<Claim> = {}): Claim {
  return {
    id: "c1",
    text: "A claim under review.",
    section: "",
    status: "unreviewed",
    links: [],
    resolution: "",
    reviewerNote: "",
    createdAt: "2026-03-01T00:00:00.000Z",
    updatedAt: "2026-03-01T00:00:00.000Z",
    reviewedAt: null,
    ...overrides,
  };
}

describe("analyzeClaim", () => {
  it("flags a claim with no source at all", () => {
    const result = analyzeClaim(claim(), [source()], NOW);
    expect(result.flags).toContain("no-source");
    expect(result.needsAttention).toBe(true);
    expect(result.sourceCount).toBe(0);
  });

  it("flags a linked source with no quote, locator or file", () => {
    const result = analyzeClaim(claim({ links: [link({ quote: "" })] }), [source()], NOW);
    expect(result.flags).toContain("evidence-missing");
    expect(result.evidenceCount).toBe(0);
  });

  it("accepts a locator as evidence even when there is no quote", () => {
    const result = analyzeClaim(
      claim({ links: [link({ quote: "", locator: "Section 3" })] }),
      [source()],
      NOW,
    );
    expect(result.flags).not.toContain("evidence-missing");
    expect(result.evidenceCount).toBe(1);
  });

  it("accepts an attached file on the source as evidence", () => {
    const withFile = source({
      attachments: [
        {
          id: "a1",
          fileName: "capture.png",
          mimeType: "image/png",
          byteSize: 1000,
          sha256: "abc",
          addedAt: "2026-03-01T00:00:00.000Z",
          preview: "",
        },
      ],
    });
    const result = analyzeClaim(claim({ links: [link({ quote: "" })] }), [withFile], NOW);
    expect(result.flags).not.toContain("evidence-missing");
    expect(result.attachmentCount).toBe(1);
  });

  it("flags a conflict when one source supports and another contradicts", () => {
    const second = source({ id: "s2", title: "Second" });
    const result = analyzeClaim(
      claim({ links: [link(), link({ id: "l2", sourceId: "s2", relation: "contradicts" })] }),
      [source(), second],
      NOW,
    );
    expect(result.flags).toContain("conflict");
    expect(result.supports).toBe(1);
    expect(result.contradicts).toBe(1);
  });

  it("flags contradiction-only when nothing supports the claim", () => {
    const result = analyzeClaim(
      claim({ links: [link({ relation: "contradicts" })] }),
      [source()],
      NOW,
    );
    expect(result.flags).toContain("contradicted-only");
    expect(result.flags).not.toContain("conflict");
  });

  it("flags unclear-only when no relation is decided", () => {
    const result = analyzeClaim(claim({ links: [link({ relation: "unclear" })] }), [source()], NOW);
    expect(result.flags).toContain("unclear-only");
  });

  it("flags a link whose source is missing from the library", () => {
    const result = analyzeClaim(claim({ links: [link({ sourceId: "gone" })] }), [source()], NOW);
    expect(result.flags).toContain("dangling-source");
    expect(result.danglingCount).toBe(1);
  });

  it("flags a stale source check after the fixed window", () => {
    const old = new Date(NOW - (STALE_AFTER_DAYS + 5) * 86_400_000).toISOString().slice(0, 10);
    const result = analyzeClaim(claim({ links: [link()] }), [source({ accessedOn: old })], NOW);
    expect(result.flags).toContain("stale-source");
  });

  it("does not flag a fresh source check", () => {
    const result = analyzeClaim(claim({ links: [link()] }), [source({ accessedOn: "2026-03-10" })], NOW);
    expect(result.flags).not.toContain("stale-source");
  });

  it("treats a source with no check date as stale", () => {
    const result = analyzeClaim(claim({ links: [link()] }), [source({ accessedOn: "" })], NOW);
    expect(result.flags).toContain("stale-source");
  });

  it("needs attention when the reviewer marked the claim as needing work", () => {
    const result = analyzeClaim(claim({ status: "needs_work" }), [], NOW);
    expect(result.needsAttention).toBe(true);
  });
});

describe("summarize", () => {
  const project: Project = {
    schemaVersion: 1,
    id: "p1",
    title: "Review",
    documentTitle: "Draft",
    reviewer: "R",
    createdAt: "2026-03-01T00:00:00.000Z",
    updatedAt: "2026-03-01T00:00:00.000Z",
    log: [],
    sources: [source(), source({ id: "s2", title: "Second" })],
    claims: [
      claim({ id: "c1", links: [link()], status: "accepted" }),
      claim({ id: "c2", links: [] }),
      claim({
        id: "c3",
        links: [link({ id: "l3" }), link({ id: "l4", sourceId: "s2", relation: "contradicts" })],
      }),
    ],
  };

  it("counts backed claims as those with attached evidence and no evidence problem", () => {
    const { summary } = summarize(project, NOW);
    expect(summary.claims).toBe(3);
    expect(summary.backed).toBe(1);
    expect(summary.backedPct).toBe(33);
    expect(summary.noSource).toBe(1);
    expect(summary.conflicts).toBe(1);
  });

  it("counts review statuses and attention totals", () => {
    const { summary } = summarize(project, NOW);
    expect(summary.byStatus.accepted).toBe(1);
    expect(summary.byStatus.unreviewed).toBe(2);
    expect(summary.reviewed).toBe(1);
    expect(summary.needsAttention).toBe(2);
  });

  it("returns zero percentages for an empty review", () => {
    const { summary } = summarize({ ...project, claims: [], sources: [] }, NOW);
    expect(summary.claims).toBe(0);
    expect(summary.backedPct).toBe(0);
  });
});
