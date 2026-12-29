import type { Claim, Project, ReviewStatus, Source } from "./types";

/** A source older than this many days since the reviewer last checked it gets a warning. */
export const STALE_AFTER_DAYS = 180;

export const FLAG_IDS = [
  "no-source",
  "dangling-source",
  "evidence-missing",
  "conflict",
  "contradicted-only",
  "unclear-only",
  "stale-source",
] as const;

export type FlagId = (typeof FLAG_IDS)[number];

export interface FlagMeta {
  id: FlagId;
  label: string;
  tone: "critical" | "warning" | "note";
  /** What the flag means, in the reviewer's terms. */
  explain: string;
}

export const FLAG_META: Record<FlagId, FlagMeta> = {
  "no-source": {
    id: "no-source",
    label: "No source",
    tone: "critical",
    explain: "No source has been linked to this claim.",
  },
  "dangling-source": {
    id: "dangling-source",
    label: "Missing source record",
    tone: "critical",
    explain: "A link points at a source that is no longer in the source library.",
  },
  "evidence-missing": {
    id: "evidence-missing",
    label: "Evidence not attached",
    tone: "critical",
    explain: "A source is linked but no quote, locator or file was attached to it.",
  },
  conflict: {
    id: "conflict",
    label: "Sources conflict",
    tone: "critical",
    explain: "The reviewer marked at least one source as supporting and one as contradicting.",
  },
  "contradicted-only": {
    id: "contradicted-only",
    label: "Only contradicted",
    tone: "critical",
    explain: "Every linked source was marked as contradicting this claim.",
  },
  "unclear-only": {
    id: "unclear-only",
    label: "Relationship unclear",
    tone: "warning",
    explain: "Sources are linked but none was marked as supporting or contradicting.",
  },
  "stale-source": {
    id: "stale-source",
    label: "Source check is stale",
    tone: "note",
    explain: `Every linked source was last checked more than ${STALE_AFTER_DAYS} days ago, or has no check date.`,
  },
};

export interface ClaimAnalysis {
  claimId: string;
  flags: FlagId[];
  sourceCount: number;
  supports: number;
  contradicts: number;
  unclear: number;
  /** Links with a quote, a locator, or an attached file on the source. */
  evidenceCount: number;
  attachmentCount: number;
  danglingCount: number;
  /** Evidence problems the reviewer should deal with. */
  needsAttention: boolean;
}

function isStale(source: Source, now: number): boolean {
  if (!source.accessedOn) return true;
  const checked = Date.parse(`${source.accessedOn}T00:00:00Z`);
  if (Number.isNaN(checked)) return true;
  const days = (now - checked) / 86_400_000;
  return days > STALE_AFTER_DAYS;
}

/**
 * Derive a claim's flags from what the reviewer recorded.
 *
 * Pure arithmetic over recorded values: counts of relations, presence of a
 * quote or file, and how long ago a source was checked. There is no scoring of
 * source quality, no fetching, and no opinion about truth.
 */
export function analyzeClaim(
  claim: Claim,
  sources: readonly Source[],
  now: number = Date.now(),
): ClaimAnalysis {
  const byId = new Map(sources.map((source) => [source.id, source]));
  const flags: FlagId[] = [];
  let supports = 0;
  let contradicts = 0;
  let unclear = 0;
  let evidenceCount = 0;
  let attachmentCount = 0;
  let danglingCount = 0;
  let staleSources = 0;
  let datedSources = 0;

  for (const link of claim.links) {
    if (link.relation === "supports") supports += 1;
    else if (link.relation === "contradicts") contradicts += 1;
    else unclear += 1;

    const source = byId.get(link.sourceId);
    if (!source) {
      danglingCount += 1;
      continue;
    }
    datedSources += 1;
    if (isStale(source, now)) staleSources += 1;
    attachmentCount += source.attachments.length;
    if (link.quote.trim() !== "" || link.locator.trim() !== "" || source.attachments.length > 0) {
      evidenceCount += 1;
    }
  }

  if (claim.links.length === 0) flags.push("no-source");
  if (danglingCount > 0) flags.push("dangling-source");
  if (claim.links.length > 0 && evidenceCount === 0) flags.push("evidence-missing");
  if (supports > 0 && contradicts > 0) flags.push("conflict");
  if (contradicts > 0 && supports === 0) flags.push("contradicted-only");
  if (claim.links.length > 0 && supports === 0 && contradicts === 0) flags.push("unclear-only");
  if (datedSources > 0 && staleSources === datedSources) flags.push("stale-source");

  const evidenceProblem = flags.some((flag) => flag !== "stale-source");
  const statusProblem = claim.status === "needs_work" || claim.status === "cannot_verify";

  return {
    claimId: claim.id,
    flags,
    sourceCount: claim.links.length,
    supports,
    contradicts,
    unclear,
    evidenceCount,
    attachmentCount,
    danglingCount,
    needsAttention: evidenceProblem || statusProblem,
  };
}

export interface Summary {
  claims: number;
  reviewed: number;
  unreviewed: number;
  withSource: number;
  noSource: number;
  conflicts: number;
  evidenceMissing: number;
  contradictedOnly: number;
  unclearOnly: number;
  dangling: number;
  stale: number;
  needsAttention: number;
  /** Claims with at least one source, at least one attached piece of evidence, and no evidence problem. */
  backed: number;
  /** Share of claims that are backed, 0-100, rounded. */
  backedPct: number;
  sources: number;
  attachments: number;
  byStatus: Record<ReviewStatus, number>;
}

export function summarize(
  project: Project,
  now: number = Date.now(),
): { summary: Summary; analyses: ClaimAnalysis[] } {
  const analyses = project.claims.map((claim) => analyzeClaim(claim, project.sources, now));
  const byStatus: Record<ReviewStatus, number> = {
    unreviewed: 0,
    accepted: 0,
    needs_work: 0,
    cannot_verify: 0,
  };
  for (const claim of project.claims) byStatus[claim.status] += 1;

  let withSource = 0;
  let noSource = 0;
  let conflicts = 0;
  let evidenceMissing = 0;
  let contradictedOnly = 0;
  let unclearOnly = 0;
  let dangling = 0;
  let stale = 0;
  let needsAttention = 0;
  let backed = 0;

  for (const analysis of analyses) {
    if (analysis.sourceCount > 0) withSource += 1;
    if (analysis.flags.includes("no-source")) noSource += 1;
    if (analysis.flags.includes("conflict")) conflicts += 1;
    if (analysis.flags.includes("evidence-missing")) evidenceMissing += 1;
    if (analysis.flags.includes("contradicted-only")) contradictedOnly += 1;
    if (analysis.flags.includes("unclear-only")) unclearOnly += 1;
    if (analysis.flags.includes("dangling-source")) dangling += 1;
    if (analysis.flags.includes("stale-source")) stale += 1;
    if (analysis.needsAttention) needsAttention += 1;
    const clean =
      analysis.sourceCount > 0 &&
      analysis.evidenceCount > 0 &&
      !analysis.flags.includes("dangling-source") &&
      !analysis.flags.includes("conflict") &&
      !analysis.flags.includes("contradicted-only") &&
      !analysis.flags.includes("unclear-only") &&
      !analysis.flags.includes("evidence-missing");
    if (clean) backed += 1;
  }

  const claims = project.claims.length;
  const summary: Summary = {
    claims,
    reviewed: claims - byStatus.unreviewed,
    unreviewed: byStatus.unreviewed,
    withSource,
    noSource,
    conflicts,
    evidenceMissing,
    contradictedOnly,
    unclearOnly,
    dangling,
    stale,
    needsAttention,
    backed,
    backedPct: claims === 0 ? 0 : Math.round((backed / claims) * 100),
    sources: project.sources.length,
    attachments: project.sources.reduce((total, source) => total + source.attachments.length, 0),
    byStatus,
  };

  return { summary, analyses };
}

export function flagsFor(
  analyses: readonly ClaimAnalysis[],
  claimId: string,
): ClaimAnalysis | undefined {
  return analyses.find((analysis) => analysis.claimId === claimId);
}
