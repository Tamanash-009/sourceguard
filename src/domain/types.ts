/**
 * SourceGuard domain types.
 *
 * Every value here is entered by a person. Nothing is inferred, fetched or
 * scored: the app records what a reviewer wrote down and reports it back.
 */

export type ReviewStatus = "unreviewed" | "accepted" | "needs_work" | "cannot_verify";

/** How the reviewer judges a source's relationship to the claim. */
export type Relation = "supports" | "contradicts" | "unclear";

export type SourceKind = "primary" | "secondary" | "dataset" | "interview" | "internal" | "other";

export const REVIEW_STATUSES: readonly ReviewStatus[] = [
  "unreviewed",
  "accepted",
  "needs_work",
  "cannot_verify",
];

export const RELATIONS: readonly Relation[] = ["supports", "contradicts", "unclear"];

export const SOURCE_KINDS: readonly SourceKind[] = [
  "primary",
  "secondary",
  "dataset",
  "interview",
  "internal",
  "other",
];

export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = {
  unreviewed: "Not reviewed",
  accepted: "Accepted",
  needs_work: "Needs work",
  cannot_verify: "Cannot verify",
};

export const RELATION_LABEL: Record<Relation, string> = {
  supports: "Supports",
  contradicts: "Contradicts",
  unclear: "Unclear",
};

export const SOURCE_KIND_LABEL: Record<SourceKind, string> = {
  primary: "Primary record",
  secondary: "Secondary report",
  dataset: "Dataset",
  interview: "Interview or note",
  internal: "Internal document",
  other: "Other",
};

/** A file the reviewer attached by hand. Stored locally, never uploaded. */
export interface Attachment {
  id: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  /** SHA-256 of the file the reviewer selected, computed in this browser. */
  sha256: string;
  addedAt: string;
  /** Downscaled preview kept with the project. */
  preview: string;
  synthetic?: boolean;
}

export interface Source {
  id: string;
  title: string;
  url: string;
  publisher: string;
  publishedOn: string;
  /** ISO date the reviewer last looked at the source. */
  accessedOn: string;
  kind: SourceKind;
  note: string;
  attachments: Attachment[];
}

/** A reviewer's recorded link between one claim and one source. */
export interface Link {
  id: string;
  sourceId: string;
  relation: Relation;
  /** The passage the reviewer copied out of the source. */
  quote: string;
  /** Page, section, table or timestamp inside the source. */
  locator: string;
  recordedAt: string;
}

export interface Claim {
  id: string;
  text: string;
  section: string;
  status: ReviewStatus;
  links: Link[];
  /** The reviewer's written decision about how to handle the claim. */
  resolution: string;
  reviewerNote: string;
  createdAt: string;
  updatedAt: string;
  reviewedAt: string | null;
}

export type LogKind =
  | "project.created"
  | "project.renamed"
  | "project.imported"
  | "claim.added"
  | "claim.edited"
  | "claim.status"
  | "claim.removed"
  | "source.added"
  | "source.edited"
  | "source.removed"
  | "source.attachment"
  | "link.added"
  | "link.edited"
  | "link.removed";

export interface LogEntry {
  id: string;
  at: string;
  kind: LogKind;
  detail: string;
}

export interface Project {
  schemaVersion: 1;
  id: string;
  title: string;
  documentTitle: string;
  reviewer: string;
  createdAt: string;
  updatedAt: string;
  claims: Claim[];
  sources: Source[];
  /** Append-only record of what changed, kept in order. */
  log: LogEntry[];
  /** True for the built-in demonstration project. */
  sample?: boolean;
}

export interface AppState {
  projects: Project[];
  activeProjectId: string | null;
}
