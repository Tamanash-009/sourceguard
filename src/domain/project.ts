import { newId } from "./id";
import {
  RELATIONS,
  REVIEW_STATUSES,
  SOURCE_KINDS,
  type AppState,
  type Attachment,
  type Claim,
  type Link,
  type LogEntry,
  type LogKind,
  type Project,
  type Relation,
  type ReviewStatus,
  type Source,
  type SourceKind,
} from "./types";

export const MAX_LOG_ENTRIES = 300;

export function emptyState(): AppState {
  return { projects: [], activeProjectId: null };
}

export function makeProject(
  input: { title: string; documentTitle: string; reviewer: string },
  now: string,
): Project {
  return {
    schemaVersion: 1,
    id: newId("prj"),
    title: input.title.trim() || "Untitled review",
    documentTitle: input.documentTitle.trim(),
    reviewer: input.reviewer.trim(),
    createdAt: now,
    updatedAt: now,
    claims: [],
    sources: [],
    log: [entry(now, "project.created", `Review "${input.title.trim() || "Untitled review"}" created.`)],
  };
}

export function makeClaim(input: { text: string; section?: string }, now: string): Claim {
  return {
    id: newId("clm"),
    text: input.text.trim(),
    section: (input.section ?? "").trim(),
    status: "unreviewed",
    links: [],
    resolution: "",
    reviewerNote: "",
    createdAt: now,
    updatedAt: now,
    reviewedAt: null,
  };
}

export function makeLink(input: {
  sourceId: string;
  relation: Relation;
  quote?: string;
  locator?: string;
}, now: string): Link {
  return {
    id: newId("lnk"),
    sourceId: input.sourceId,
    relation: input.relation,
    quote: (input.quote ?? "").trim(),
    locator: (input.locator ?? "").trim(),
    recordedAt: now,
  };
}

export function makeSource(input: Partial<Source>, now: string): Source {
  return {
    id: input.id ?? newId("src"),
    title: (input.title ?? "").trim(),
    url: (input.url ?? "").trim(),
    publisher: (input.publisher ?? "").trim(),
    publishedOn: input.publishedOn ?? "",
    accessedOn: input.accessedOn ?? now.slice(0, 10),
    kind: input.kind ?? "other",
    note: (input.note ?? "").trim(),
    attachments: input.attachments ?? [],
  };
}

function entry(at: string, kind: LogKind, detail: string): LogEntry {
  return { id: newId("log"), at, kind, detail };
}

function withLog(project: Project, at: string, kind: LogKind, detail: string): Project {
  const log = [...project.log, entry(at, kind, detail)].slice(-MAX_LOG_ENTRIES);
  return { ...project, updatedAt: at, log };
}

export type Action =
  | { type: "hydrate"; state: AppState }
  | { type: "create-project"; project: Project }
  | { type: "import-project"; project: Project }
  | { type: "select-project"; projectId: string | null }
  | { type: "rename-project"; projectId: string; title: string; documentTitle: string; reviewer: string }
  | { type: "delete-project"; projectId: string }
  | { type: "add-claim"; projectId: string; claim: Claim }
  | { type: "update-claim"; projectId: string; claimId: string; patch: Partial<Pick<Claim, "text" | "section" | "reviewerNote" | "resolution">> }
  | { type: "set-status"; projectId: string; claimId: string; status: ReviewStatus }
  | { type: "delete-claim"; projectId: string; claimId: string }
  | { type: "add-source"; projectId: string; source: Source }
  | { type: "update-source"; projectId: string; source: Source }
  | { type: "delete-source"; projectId: string; sourceId: string }
  | { type: "attach-file"; projectId: string; sourceId: string; attachment: Attachment }
  | { type: "remove-attachment"; projectId: string; sourceId: string; attachmentId: string }
  | { type: "add-link"; projectId: string; claimId: string; link: Link }
  | { type: "update-link"; projectId: string; claimId: string; linkId: string; patch: Partial<Pick<Link, "relation" | "quote" | "locator" | "sourceId">> }
  | { type: "remove-link"; projectId: string; claimId: string; linkId: string };

function mapProject(
  state: AppState,
  projectId: string,
  change: (project: Project) => Project,
): AppState {
  let touched = false;
  const projects = state.projects.map((project) => {
    if (project.id !== projectId) return project;
    touched = true;
    return change(project);
  });
  return touched ? { ...state, projects } : state;
}

function mapClaim(project: Project, claimId: string, change: (claim: Claim) => Claim): Project {
  return {
    ...project,
    claims: project.claims.map((claim) => (claim.id === claimId ? change(claim) : claim)),
  };
}

export function reduce(state: AppState, action: Action, now: string): AppState {
  switch (action.type) {
    case "hydrate":
      return action.state;
    case "create-project": {
      return {
        projects: [...state.projects, action.project],
        activeProjectId: action.project.id,
      };
    }
    case "import-project": {
      const incoming = { ...action.project, id: action.project.id || newId("prj") };
      const exists = state.projects.some((project) => project.id === incoming.id);
      const project = exists ? { ...incoming, id: newId("prj") } : incoming;
      const logged = withLog(project, now, "project.imported", `Imported from a SourceGuard file.`);
      return { projects: [...state.projects, logged], activeProjectId: logged.id };
    }
    case "select-project":
      return { ...state, activeProjectId: action.projectId };
    case "rename-project":
      return mapProject(state, action.projectId, (project) =>
        withLog(
          {
            ...project,
            title: action.title.trim() || project.title,
            documentTitle: action.documentTitle.trim(),
            reviewer: action.reviewer.trim(),
          },
          now,
          "project.renamed",
          "Project details updated.",
        ),
      );
    case "delete-project": {
      const projects = state.projects.filter((project) => project.id !== action.projectId);
      const activeProjectId =
        state.activeProjectId === action.projectId ? (projects[0]?.id ?? null) : state.activeProjectId;
      return { projects, activeProjectId };
    }
    case "add-claim":
      return mapProject(state, action.projectId, (project) =>
        withLog(
          { ...project, claims: [...project.claims, action.claim] },
          now,
          "claim.added",
          `Claim added: "${truncate(action.claim.text)}"`,
        ),
      );
    case "update-claim":
      return mapProject(state, action.projectId, (project) =>
        withLog(
          mapClaim(project, action.claimId, (claim) => ({
            ...claim,
            ...action.patch,
            updatedAt: now,
          })),
          now,
          "claim.edited",
          "Claim text or notes edited.",
        ),
      );
    case "set-status":
      return mapProject(state, action.projectId, (project) =>
        withLog(
          mapClaim(project, action.claimId, (claim) => ({
            ...claim,
            status: action.status,
            updatedAt: now,
            reviewedAt: action.status === "unreviewed" ? null : now,
          })),
          now,
          "claim.status",
          `Claim marked ${action.status.replace("_", " ")}.`,
        ),
      );
    case "delete-claim":
      return mapProject(state, action.projectId, (project) =>
        withLog(
          { ...project, claims: project.claims.filter((claim) => claim.id !== action.claimId) },
          now,
          "claim.removed",
          "Claim removed.",
        ),
      );
    case "add-source":
      return mapProject(state, action.projectId, (project) =>
        withLog(
          { ...project, sources: [...project.sources, action.source] },
          now,
          "source.added",
          `Source added: "${truncate(action.source.title)}"`,
        ),
      );
    case "update-source":
      return mapProject(state, action.projectId, (project) =>
        withLog(
          {
            ...project,
            sources: project.sources.map((source) =>
              source.id === action.source.id ? action.source : source,
            ),
          },
          now,
          "source.edited",
          `Source updated: "${truncate(action.source.title)}"`,
        ),
      );
    case "delete-source":
      return mapProject(state, action.projectId, (project) => {
        const removed = project.sources.find((source) => source.id === action.sourceId);
        return withLog(
          {
            ...project,
            sources: project.sources.filter((source) => source.id !== action.sourceId),
            claims: project.claims.map((claim) => ({
              ...claim,
              links: claim.links.filter((link) => link.sourceId !== action.sourceId),
            })),
          },
          now,
          "source.removed",
          `Source removed: "${truncate(removed?.title ?? "unknown")}" and its links.`,
        );
      });
    case "attach-file":
      return mapProject(state, action.projectId, (project) =>
        withLog(
          {
            ...project,
            sources: project.sources.map((source) =>
              source.id === action.sourceId
                ? { ...source, attachments: [...source.attachments, action.attachment] }
                : source,
            ),
          },
          now,
          "source.attachment",
          `File attached: ${action.attachment.fileName}`,
        ),
      );
    case "remove-attachment":
      return mapProject(state, action.projectId, (project) =>
        withLog(
          {
            ...project,
            sources: project.sources.map((source) =>
              source.id === action.sourceId
                ? {
                    ...source,
                    attachments: source.attachments.filter(
                      (attachment) => attachment.id !== action.attachmentId,
                    ),
                  }
                : source,
            ),
          },
          now,
          "source.attachment",
          "Attached file removed.",
        ),
      );
    case "add-link":
      return mapProject(state, action.projectId, (project) =>
        withLog(
          mapClaim(project, action.claimId, (claim) => ({
            ...claim,
            links: [...claim.links, action.link],
            updatedAt: now,
          })),
          now,
          "link.added",
          "Source linked to a claim.",
        ),
      );
    case "update-link":
      return mapProject(state, action.projectId, (project) =>
        withLog(
          mapClaim(project, action.claimId, (claim) => ({
            ...claim,
            links: claim.links.map((link) =>
              link.id === action.linkId ? { ...link, ...action.patch } : link,
            ),
            updatedAt: now,
          })),
          now,
          "link.edited",
          "Link evidence edited.",
        ),
      );
    case "remove-link":
      return mapProject(state, action.projectId, (project) =>
        withLog(
          mapClaim(project, action.claimId, (claim) => ({
            ...claim,
            links: claim.links.filter((link) => link.id !== action.linkId),
            updatedAt: now,
          })),
          now,
          "link.removed",
          "Source unlinked from a claim.",
        ),
      );
    default: {
      const never: never = action;
      return never;
    }
  }
}

function truncate(text: string, max = 60): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

export interface ImportResult {
  ok: boolean;
  project?: Project;
  warnings: string[];
  error?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function parseAttachment(value: unknown, warnings: string[]): Attachment | null {
  if (!isRecord(value)) {
    warnings.push("An attachment entry was not an object and was skipped.");
    return null;
  }
  const fileName = asString(value.fileName).trim();
  if (!fileName) {
    warnings.push("An attachment entry had no file name and was skipped.");
    return null;
  }
  const rawPreview = asString(value.preview);
  const preview = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(rawPreview) && rawPreview.length <= 2_000_000 ? rawPreview : "";
  if (rawPreview && !preview) warnings.push("An unsupported attachment preview was omitted for privacy.");
  return {
    id: asString(value.id) || newId("att"),
    fileName,
    mimeType: asString(value.mimeType, "application/octet-stream"),
    byteSize: typeof value.byteSize === "number" && value.byteSize >= 0 ? value.byteSize : 0,
    sha256: asString(value.sha256),
    addedAt: asString(value.addedAt),
    preview,
    synthetic: value.synthetic === true,
  };
}

function parseSource(value: unknown, warnings: string[]): Source | null {
  if (!isRecord(value)) {
    warnings.push("A source entry was not an object and was skipped.");
    return null;
  }
  const title = asString(value.title).trim();
  if (!title) {
    warnings.push("A source entry had no title and was skipped.");
    return null;
  }
  const attachments = Array.isArray(value.attachments)
    ? value.attachments
        .map((item) => parseAttachment(item, warnings))
        .filter((item): item is Attachment => item !== null)
    : [];
  return {
    id: asString(value.id) || newId("src"),
    title,
    url: asString(value.url),
    publisher: asString(value.publisher),
    publishedOn: asString(value.publishedOn),
    accessedOn: asString(value.accessedOn),
    kind: asEnum<SourceKind>(value.kind, SOURCE_KINDS, "other"),
    note: asString(value.note),
    attachments,
  };
}

function parseLink(value: unknown, warnings: string[]): Link | null {
  if (!isRecord(value)) {
    warnings.push("A link entry was not an object and was skipped.");
    return null;
  }
  const sourceId = asString(value.sourceId);
  if (!sourceId) {
    warnings.push("A link entry had no source and was skipped.");
    return null;
  }
  return {
    id: asString(value.id) || newId("lnk"),
    sourceId,
    relation: asEnum<Relation>(value.relation, RELATIONS, "unclear"),
    quote: asString(value.quote),
    locator: asString(value.locator),
    recordedAt: asString(value.recordedAt),
  };
}

function parseClaim(value: unknown, warnings: string[]): Claim | null {
  if (!isRecord(value)) {
    warnings.push("A claim entry was not an object and was skipped.");
    return null;
  }
  const text = asString(value.text).trim();
  if (!text) {
    warnings.push("A claim entry had no text and was skipped.");
    return null;
  }
  const links = Array.isArray(value.links)
    ? value.links.map((item) => parseLink(item, warnings)).filter((item): item is Link => item !== null)
    : [];
  return {
    id: asString(value.id) || newId("clm"),
    text,
    section: asString(value.section),
    status: asEnum<ReviewStatus>(value.status, REVIEW_STATUSES, "unreviewed"),
    links,
    resolution: asString(value.resolution),
    reviewerNote: asString(value.reviewerNote),
    createdAt: asString(value.createdAt),
    updatedAt: asString(value.updatedAt),
    reviewedAt: typeof value.reviewedAt === "string" ? value.reviewedAt : null,
  };
}

function parseLog(value: unknown): LogEntry[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .map((item) => ({
      id: asString(item.id) || newId("log"),
      at: asString(item.at),
      kind: asString(item.kind, "claim.edited") as LogKind,
      detail: asString(item.detail),
    }))
    .slice(-MAX_LOG_ENTRIES);
}

/**
 * Validate an imported SourceGuard JSON file.
 *
 * Unknown or malformed entries are skipped with a warning rather than trusted,
 * and the schema version must match exactly.
 */
export function parseProjectFile(raw: string): ImportResult {
  const warnings: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, warnings, error: "That file is not valid JSON." };
  }
  if (!isRecord(parsed)) {
    return { ok: false, warnings, error: "The file does not contain a project object." };
  }
  if (parsed.schemaVersion !== 1) {
    return {
      ok: false,
      warnings,
      error: "This file was not written by SourceGuard, or uses a newer format (schemaVersion 1 expected).",
    };
  }
  if (!Array.isArray(parsed.claims) || !Array.isArray(parsed.sources)) {
    return { ok: false, warnings, error: "The project is missing its claims or sources list." };
  }

  const sources = parsed.sources
    .map((item) => parseSource(item, warnings))
    .filter((item): item is Source => item !== null);
  const sourceIds = new Set(sources.map((source) => source.id));
  if (sourceIds.size !== sources.length) return { ok: false, warnings, error: "Duplicate source IDs: the relationships in this file are ambiguous." };
  const claims = parsed.claims
    .map((item) => parseClaim(item, warnings))
    .filter((item): item is Claim => item !== null)
    .map((claim) => {
      const kept = claim.links.filter((link) => sourceIds.has(link.sourceId));
      if (kept.length !== claim.links.length) {
        warnings.push(
          `Claim "${claim.text.slice(0, 40)}…" referenced ${claim.links.length - kept.length} source(s) that are not in the file. Those links were dropped.`,
        );
      }
      return { ...claim, links: kept };
    });

  const idsUnique = (records: {id:string}[]) => new Set(records.map((record) => record.id)).size === records.length;
  if (!idsUnique(claims) || claims.some((claim) => !idsUnique(claim.links)) || sources.some((source) => !idsUnique(source.attachments))) {
    return { ok: false, warnings, error: "Duplicate record IDs: review records cannot be imported safely." };
  }
  const project: Project = {
    schemaVersion: 1,
    id: /^[A-Za-z0-9_-]{1,120}$/.test(asString(parsed.id)) ? asString(parsed.id) : newId("prj"),
    title: asString(parsed.title, "Imported review").trim() || "Imported review",
    documentTitle: asString(parsed.documentTitle),
    reviewer: asString(parsed.reviewer),
    createdAt: asString(parsed.createdAt),
    updatedAt: asString(parsed.updatedAt),
    claims,
    sources,
    log: parseLog(parsed.log),
    sample: parsed.sample === true,
  };
  return { ok: true, project, warnings };
}
