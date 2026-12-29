import { analyzeClaim, summarize, FLAG_META, type FlagId, type Summary } from "./analysis";
import {
  RELATION_LABEL,
  REVIEW_STATUS_LABEL,
  SOURCE_KIND_LABEL,
  type Project,
  type Relation,
  type ReviewStatus,
  type Source,
} from "./types";

export interface ReportSourceLine {
  title: string;
  url: string;
  publisher: string;
  kind: string;
  publishedOn: string;
  accessedOn: string;
  relation: Relation;
  quote: string;
  locator: string;
  attachments: { fileName: string; sha256: string; byteSize: number }[];
}

export interface ReportRow {
  index: number;
  claimId: string;
  text: string;
  section: string;
  status: ReviewStatus;
  flags: FlagId[];
  flagLabels: string[];
  sources: ReportSourceLine[];
  resolution: string;
  reviewerNote: string;
}

export interface ReportModel {
  title: string;
  documentTitle: string;
  reviewer: string;
  generatedAt: string;
  summary: Summary;
  rows: ReportRow[];
  conflicts: ReportRow[];
  noEvidence: ReportRow[];
  library: Source[];
  limits: string[];
}

export const REPORT_LIMITS: readonly string[] = [
  "SourceGuard does not open, fetch or check any link. A URL here is text a reviewer typed.",
  "It does not decide whether a source is real, reliable, current or relevant. The supports/contradicts marks are the reviewer's own.",
  "It does not judge whether a quote was copied correctly. Compare the quote with the source yourself.",
  "A file hash proves only that the attached file has not changed since it was attached. It says nothing about what the file shows.",
  "A claim marked Accepted means a reviewer signed it off. It is not a finding that the claim is true.",
  "Nothing here is a substitute for editorial or legal sign-off.",
];

function sourceLine(
  project: Project,
  link: { sourceId: string; relation: Relation; quote: string; locator: string },
): ReportSourceLine | null {
  const source = project.sources.find((candidate) => candidate.id === link.sourceId);
  if (!source) return null;
  return {
    title: source.title,
    url: source.url,
    publisher: source.publisher,
    kind: SOURCE_KIND_LABEL[source.kind],
    publishedOn: source.publishedOn,
    accessedOn: source.accessedOn,
    relation: link.relation,
    quote: link.quote,
    locator: link.locator,
    attachments: source.attachments.map((attachment) => ({
      fileName: attachment.fileName,
      sha256: attachment.sha256,
      byteSize: attachment.byteSize,
    })),
  };
}

export function buildReport(project: Project, generatedAt: string = new Date().toISOString()): ReportModel {
  const parsed = Date.parse(generatedAt);
  const now = Number.isNaN(parsed) ? Date.now() : parsed;
  const { summary } = summarize(project, now);

  const rows: ReportRow[] = project.claims.map((claim, index) => {
    const analysis = analyzeClaim(claim, project.sources, now);
    const sources = claim.links
      .map((link) => sourceLine(project, link))
      .filter((line): line is ReportSourceLine => line !== null);
    return {
      index: index + 1,
      claimId: claim.id,
      text: claim.text,
      section: claim.section,
      status: claim.status,
      flags: analysis.flags,
      flagLabels: analysis.flags.map((flag) => FLAG_META[flag].label),
      sources,
      resolution: claim.resolution,
      reviewerNote: claim.reviewerNote,
    };
  });

  return {
    title: project.title,
    documentTitle: project.documentTitle,
    reviewer: project.reviewer,
    generatedAt,
    summary,
    rows,
    conflicts: rows.filter((row) => row.flags.includes("conflict")),
    noEvidence: rows.filter(
      (row) =>
        row.flags.includes("no-source") ||
        row.flags.includes("evidence-missing") ||
        row.flags.includes("dangling-source"),
    ),
    library: project.sources,
    limits: [...REPORT_LIMITS],
  };
}

function literal(value: string): string {
  return value.replace(/[&<>]/g, (char) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;" })[char]!)
    .replace(/[\\`*_[\]{}!~|]/g, "\\$&");
}
function cell(value: string): string {
  return literal(value.replace(/\r?\n/g, " ").trim());
}

function quoteBlock(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => `> ${literal(line)}`.trimEnd())
    .join("\n");
}

export function toMarkdown(model: ReportModel): string {
  const s = model.summary;
  const lines: string[] = [];
  lines.push(`# SourceGuard evidence report — ${cell(model.title)}`);
  lines.push("");
  lines.push(
    "A claim-by-claim record of what a reviewer linked, what evidence they attached, and what is still open.",
  );
  lines.push("");
  lines.push(`- **Document:** ${cell(model.documentTitle || "Not recorded")}`);
  lines.push(`- **Reviewer:** ${cell(model.reviewer || "Not recorded")}`);
  lines.push(`- **Generated:** ${model.generatedAt}`);
  lines.push(`- **Claims:** ${s.claims}`);
  lines.push("");
  lines.push("## Summary");
  lines.push("");
  lines.push(`- Backed claims: **${s.backed} of ${s.claims}** (${s.backedPct}%)`);
  lines.push(`- Claims with at least one source: ${s.withSource}`);
  lines.push(`- Claims with no source: ${s.noSource}`);
  lines.push(`- Claims where sources conflict: ${s.conflicts}`);
  lines.push(`- Claims with a source but no attached evidence: ${s.evidenceMissing}`);
  lines.push(`- Claims contradicted by every linked source: ${s.contradictedOnly}`);
  lines.push(`- Claims with no clear relationship recorded: ${s.unclearOnly}`);
  lines.push(`- Sources in the library: ${s.sources} (${s.attachments} attached files)`);
  lines.push(
    `- Review status: ${s.byStatus.accepted} accepted, ${s.byStatus.needs_work} needs work, ${s.byStatus.cannot_verify} cannot verify, ${s.byStatus.unreviewed} not reviewed`,
  );
  lines.push("");
  lines.push(
    "A claim counts as **backed** when it has at least one linked source, at least one attached quote, locator or file, and no conflict, contradiction-only, unclear-only, missing-evidence or dangling-source flag. Backed means a reviewer recorded evidence. It does not mean the claim is true.",
  );
  lines.push("");
  lines.push("## Claim ledger");
  lines.push("");
  lines.push("| # | Claim | Review | S / C / U | Evidence | Flags |");
  lines.push("| --- | --- | --- | --- | --- | --- |");
  for (const row of model.rows) {
    const counts = `${row.sources.filter((source) => source.relation === "supports").length} / ${row.sources.filter((source) => source.relation === "contradicts").length} / ${row.sources.filter((source) => source.relation === "unclear").length}`;
    const evidence = row.sources.some(
      (source) => source.quote || source.locator || source.attachments.length > 0,
    )
      ? "attached"
      : "none";
    const flags = row.flagLabels.length > 0 ? row.flagLabels.join(", ") : "—";
    lines.push(
      `| ${row.index} | ${cell(row.text)} | ${REVIEW_STATUS_LABEL[row.status]} | ${counts} | ${evidence} | ${cell(flags)} |`,
    );
  }
  lines.push("");
  lines.push("S / C / U = sources the reviewer marked as supporting / contradicting / unclear.");
  lines.push("");
  lines.push("## Claim detail");
  lines.push("");
  for (const row of model.rows) {
    lines.push(`### ${row.index}. ${cell(row.text)}`);
    lines.push("");
    if (row.section) lines.push(`*Section:* ${cell(row.section)}`);
    lines.push(`*Review status:* ${REVIEW_STATUS_LABEL[row.status]}`);
    if (row.flagLabels.length > 0) lines.push(`*Flags:* ${row.flagLabels.join(", ")}`);
    if (row.sources.length === 0) {
      lines.push("");
      lines.push("_No source linked._");
    }
    for (const source of row.sources) {
      lines.push("");
      lines.push(`**${RELATION_LABEL[source.relation]} — ${cell(source.title)}** (${source.kind})`);
      if (source.url) lines.push(`Source URL as recorded: ${cell(source.url)}`);
      if (source.publisher) lines.push(`Publisher: ${cell(source.publisher)}`);
      if (source.publishedOn) lines.push(`Published: ${cell(source.publishedOn)}`);
      if (source.accessedOn) lines.push(`Last checked: ${cell(source.accessedOn)}`);
      if (source.locator) lines.push(`Locator: ${cell(source.locator)}`);
      if (source.quote) {
        lines.push("");
        lines.push(quoteBlock(source.quote));
      }
      for (const attachment of source.attachments) {
        lines.push(
          `Attached file: ${cell(attachment.fileName)} (${attachment.byteSize} bytes, sha256 ${cell(attachment.sha256)})`,
        );
      }
    }
    if (row.resolution) {
      lines.push("");
      lines.push(`**Reviewer decision:** ${cell(row.resolution)}`);
    }
    if (row.reviewerNote) {
      lines.push("");
      lines.push(`**Reviewer note:** ${cell(row.reviewerNote)}`);
    }
    lines.push("");
  }
  lines.push("## Conflicts to resolve");
  lines.push("");
  if (model.conflicts.length === 0) {
    lines.push("No claim has both a supporting and a contradicting source recorded.");
  } else {
    for (const row of model.conflicts) {
      lines.push(`- **Claim ${row.index}:** ${cell(row.text)}`);
      lines.push(
        `  - Contradicting: ${row.sources
          .filter((source) => source.relation === "contradicts")
          .map((source) => cell(source.title))
          .join("; ")}`,
      );
      lines.push(
        `  - Supporting: ${row.sources
          .filter((source) => source.relation === "supports")
          .map((source) => cell(source.title))
          .join("; ")}`,
      );
      if (!row.resolution) lines.push("  - No reviewer decision recorded.");
    }
  }
  lines.push("");
  lines.push("## Claims without attached evidence");
  lines.push("");
  if (model.noEvidence.length === 0) {
    lines.push("Every claim has a source with something attached to it.");
  } else {
    for (const row of model.noEvidence) {
      lines.push(`- **Claim ${row.index}:** ${cell(row.text)} — ${row.flagLabels.join(", ")}`);
    }
  }
  lines.push("");
  lines.push("## Source library");
  lines.push("");
  if (model.library.length === 0) lines.push("No sources recorded.");
  for (const source of model.library) {
    const bits = [SOURCE_KIND_LABEL[source.kind]];
    if (source.publisher) bits.push(cell(source.publisher));
    if (source.publishedOn) bits.push(`published ${cell(source.publishedOn)}`);
    if (source.accessedOn) bits.push(`checked ${cell(source.accessedOn)}`);
    lines.push(`- **${cell(source.title)}** — ${bits.join(", ")}`);
    if (source.url) lines.push(`  - URL as recorded: ${cell(source.url)}`);
    if (source.note) lines.push(`  - Note: ${cell(source.note)}`);
    for (const attachment of source.attachments) {
      lines.push(`  - Attached: ${cell(attachment.fileName)} (sha256 ${cell(attachment.sha256)})`);
    }
  }
  lines.push("");
  lines.push("## What this report does not establish");
  lines.push("");
  for (const limit of model.limits) lines.push(`- ${limit}`);
  lines.push("");
  lines.push("---");
  lines.push("");
  lines.push("Produced by SourceGuard, a local-first checklist. It records and exposes; it does not verify.");
  lines.push("");
  return lines.join("\n");
}

function csvCell(value: string): string {
  let text = value.replace(/\r?\n/g, " ");
  if (/^\s*[=+\-@]|^[\t\r\n]/.test(text)) text = `'${text}`;
  if (/[",]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(model: ReportModel): string {
  const header = [
    "claim_number",
    "claim",
    "section",
    "review_status",
    "sources",
    "supports",
    "contradicts",
    "unclear",
    "evidence_attached",
    "flags",
    "reviewer_decision",
    "reviewer_note",
  ];
  const rows = model.rows.map((row) => [
    String(row.index),
    row.text,
    row.section,
    REVIEW_STATUS_LABEL[row.status],
    row.sources.map((source) => source.title).join(" | "),
    String(row.sources.filter((source) => source.relation === "supports").length),
    String(row.sources.filter((source) => source.relation === "contradicts").length),
    String(row.sources.filter((source) => source.relation === "unclear").length),
    row.sources.some((source) => source.quote || source.locator || source.attachments.length > 0)
      ? "yes"
      : "no",
    row.flagLabels.join("; "),
    row.resolution,
    row.reviewerNote,
  ]);
  return `${[header, ...rows].map((line) => line.map(csvCell).join(",")).join("\n")}\n`;
}

export function toJson(project: Project): string {
  return `${JSON.stringify(project, null, 2)}\n`;
}

export function reportFileName(project: Project, extension: string, generatedAt: string): string {
  const slug = project.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  const date = generatedAt.slice(0, 10);
  return `${slug || "sourceguard"}-evidence-${date}.${extension}`;
}
