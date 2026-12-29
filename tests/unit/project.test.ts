import { describe, expect, it } from "vitest";
import { emptyState, makeClaim, makeLink, makeProject, makeSource, parseProjectFile, reduce } from "@/domain/project";
import type { Project } from "@/domain/types";

const NOW = "2026-03-14T09:30:00.000Z";

function withProject(): { state: ReturnType<typeof emptyState>; project: Project } {
  const project = makeProject({ title: "Draft check", documentTitle: "Draft v2", reviewer: "Sam" }, NOW);
  const state = reduce(emptyState(), { type: "create-project", project }, NOW);
  return { state, project };
}

describe("reduce", () => {
  it("creates a project with a trail entry", () => {
    const { state, project } = withProject();
    expect(state.projects).toHaveLength(1);
    expect(state.activeProjectId).toBe(project.id);
    expect(state.projects[0]?.log[0]?.kind).toBe("project.created");
  });

  it("adds a claim and records it in the trail", () => {
    const { state, project } = withProject();
    const claim = makeClaim({ text: "A claim", section: "Intro" }, NOW);
    const next = reduce(state, { type: "add-claim", projectId: project.id, claim }, NOW);
    expect(next.projects[0]?.claims).toHaveLength(1);
    expect(next.projects[0]?.log.at(-1)?.kind).toBe("claim.added");
  });

  it("links a source and can unlink it again", () => {
    const { state, project } = withProject();
    const claim = makeClaim({ text: "A claim" }, NOW);
    const source = makeSource({ title: "Report" }, NOW);
    let next = reduce(state, { type: "add-claim", projectId: project.id, claim }, NOW);
    next = reduce(next, { type: "add-source", projectId: project.id, source }, NOW);
    const link = makeLink({ sourceId: source.id, relation: "supports", quote: "quote" }, NOW);
    next = reduce(next, { type: "add-link", projectId: project.id, claimId: claim.id, link }, NOW);
    expect(next.projects[0]?.claims[0]?.links).toHaveLength(1);

    next = reduce(next, { type: "remove-link", projectId: project.id, claimId: claim.id, linkId: link.id }, NOW);
    expect(next.projects[0]?.claims[0]?.links).toHaveLength(0);
  });

  it("stamps reviewedAt when a status is set, and clears it when reset", () => {
    const { state, project } = withProject();
    const claim = makeClaim({ text: "A claim" }, NOW);
    let next = reduce(state, { type: "add-claim", projectId: project.id, claim }, NOW);
    next = reduce(
      next,
      { type: "set-status", projectId: project.id, claimId: claim.id, status: "accepted" },
      "2026-03-15T10:00:00.000Z",
    );
    expect(next.projects[0]?.claims[0]?.reviewedAt).toBe("2026-03-15T10:00:00.000Z");
    next = reduce(
      next,
      { type: "set-status", projectId: project.id, claimId: claim.id, status: "unreviewed" },
      "2026-03-16T10:00:00.000Z",
    );
    expect(next.projects[0]?.claims[0]?.reviewedAt).toBeNull();
  });

  it("clears links when a source is removed", () => {
    const { state, project } = withProject();
    const claim = makeClaim({ text: "A claim" }, NOW);
    const source = makeSource({ title: "Report" }, NOW);
    let next = reduce(state, { type: "add-claim", projectId: project.id, claim }, NOW);
    next = reduce(next, { type: "add-source", projectId: project.id, source }, NOW);
    next = reduce(
      next,
      {
        type: "add-link",
        projectId: project.id,
        claimId: claim.id,
        link: makeLink({ sourceId: source.id, relation: "supports" }, NOW),
      },
      NOW,
    );
    next = reduce(next, { type: "delete-source", projectId: project.id, sourceId: source.id }, NOW);
    expect(next.projects[0]?.sources).toHaveLength(0);
    expect(next.projects[0]?.claims[0]?.links).toHaveLength(0);
  });

  it("keeps the trail bounded", () => {
    const { state, project } = withProject();
    let next = state;
    for (let index = 0; index < 320; index += 1) {
      next = reduce(
        next,
        { type: "add-claim", projectId: project.id, claim: makeClaim({ text: `Claim ${index}` }, NOW) },
        NOW,
      );
    }
    expect(next.projects[0]?.log.length).toBeLessThanOrEqual(300);
  });

  it("leaves other projects untouched", () => {
    const first = makeProject({ title: "One", documentTitle: "", reviewer: "" }, NOW);
    const second = makeProject({ title: "Two", documentTitle: "", reviewer: "" }, NOW);
    let state = reduce(emptyState(), { type: "create-project", project: first }, NOW);
    state = reduce(state, { type: "create-project", project: second }, NOW);
    state = reduce(
      state,
      { type: "add-claim", projectId: second.id, claim: makeClaim({ text: "Only here" }, NOW) },
      NOW,
    );
    expect(state.projects[0]?.claims).toHaveLength(0);
    expect(state.projects[1]?.claims).toHaveLength(1);
  });
});

describe("parseProjectFile", () => {
  it("rejects text that is not JSON", () => {
    const result = parseProjectFile("not json at all");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/not valid JSON/i);
  });

  it("rejects a file without the SourceGuard schema version", () => {
    const result = parseProjectFile(JSON.stringify({ claims: [], sources: [] }));
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/schemaVersion/);
  });

  it("rejects a project missing its lists", () => {
    const result = parseProjectFile(JSON.stringify({ schemaVersion: 1, claims: [] }));
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/missing its claims or sources/i);
  });

  it("imports a valid project and keeps its claims", () => {
    const project = makeProject({ title: "Imported", documentTitle: "D", reviewer: "R" }, NOW);
    project.claims.push(makeClaim({ text: "Keep me" }, NOW));
    const result = parseProjectFile(JSON.stringify(project));
    expect(result.ok).toBe(true);
    expect(result.project?.claims).toHaveLength(1);
    expect(result.project?.title).toBe("Imported");
  });

  it("drops links to sources that are not in the file and warns", () => {
    const project = makeProject({ title: "Imported", documentTitle: "", reviewer: "" }, NOW);
    const claim = makeClaim({ text: "Has a dangling link" }, NOW);
    claim.links.push(makeLink({ sourceId: "missing", relation: "supports" }, NOW));
    project.claims.push(claim);
    const result = parseProjectFile(JSON.stringify(project));
    expect(result.ok).toBe(true);
    expect(result.project?.claims[0]?.links).toHaveLength(0);
    expect(result.warnings.join(" ")).toMatch(/not in the file/);
  });

  it("falls back to safe values for unknown enums", () => {
    const raw = {
      schemaVersion: 1,
      title: "Odd file",
      sources: [{ id: "s1", title: "Source", kind: "made-up" }],
      claims: [{ id: "c1", text: "Claim", status: "totally-accepted", links: [{ sourceId: "s1", relation: "maybe" }] }],
    };
    const result = parseProjectFile(JSON.stringify(raw));
    expect(result.project?.sources[0]?.kind).toBe("other");
    expect(result.project?.claims[0]?.status).toBe("unreviewed");
    expect(result.project?.claims[0]?.links[0]?.relation).toBe("unclear");
  });

  it("skips entries with no text and says so", () => {
    const raw = {
      schemaVersion: 1,
      sources: [],
      claims: [{ id: "c1", text: "   " }, { id: "c2", text: "Real claim" }],
    };
    const result = parseProjectFile(JSON.stringify(raw));
    expect(result.project?.claims).toHaveLength(1);
    expect(result.warnings.join(" ")).toMatch(/no text/);
  });
});

describe("import trust boundary", () => {
  it("omits remote, SVG, and malformed imported preview URLs", () => {
    for (const preview of ["https://example.invalid/tracker.png", "data:image/svg+xml,<svg/>", "blob:remote", "data:image/png;base64,?"]) {
      const result = parseProjectFile(JSON.stringify({ schemaVersion: 1, sources: [{id:"s1",title:"Source", attachments:[{id:"attachment",fileName:"x.png",preview}]}], claims:[] }));
      expect(result.ok).toBe(true);
      expect(result.project?.sources[0]?.attachments[0]?.preview).toBe("");
      expect(result.warnings.join(" ")).toContain("privacy");
    }
  });
  it("preserves a valid local raster data preview", () => {
    const result = parseProjectFile(JSON.stringify({schemaVersion:1,sources:[{title:"Source",attachments:[{fileName:"x.png",preview:"data:image/png;base64,AA=="}]}],claims:[]}));
    expect(result.project?.sources[0]?.attachments[0]?.preview).toBe("data:image/png;base64,AA==");
  });
  it("rejects duplicate sources rather than guessing relations", () => {
    const result = parseProjectFile(JSON.stringify({schemaVersion:1,sources:[{id:"x",title:"One"},{id:"x",title:"Two"}],claims:[]}));
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/duplicate source/i);
  });
  it("rejects duplicate claim identities", () => {
    const result = parseProjectFile(JSON.stringify({schemaVersion:1,sources:[],claims:[{id:"x",text:"One"},{id:"x",text:"Two"}]}));
    expect(result.ok).toBe(false);
  });
  it("regenerates unsafe project routing IDs", () => {
    const result = parseProjectFile(JSON.stringify({schemaVersion:1,id:"x&wrong=1",sources:[],claims:[]}));
    expect(result.project?.id).toMatch(/^prj_/);
  });
});
