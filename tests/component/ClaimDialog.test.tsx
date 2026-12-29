import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ClaimDialog } from "@/components/ClaimDialog";
import { makeClaim, makeLink, makeProject, makeSource } from "@/domain/project";
import type { Project } from "@/domain/types";
import { makeState, renderWithApp } from "../helpers";

const NOW = "2026-03-14T09:30:00.000Z";

function projectFixture(): Project {
  const project = makeProject({ title: "Check", documentTitle: "Draft", reviewer: "Sam" }, NOW);
  project.sources.push(
    makeSource({ id: "src_a", title: "Utility report", kind: "primary" }, NOW),
    makeSource({ id: "src_b", title: "Independent audit", kind: "secondary" }, NOW),
  );
  return project;
}

describe("ClaimDialog", () => {
  it("refuses to save a claim with no text and explains why", async () => {
    const user = userEvent.setup();
    const project = projectFixture();
    renderWithApp(<ClaimDialog open project={project} claim={null} onClose={() => {}} />);

    await user.click(await screen.findByRole("button", { name: "Add claim" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Enter the claim as it appears/i);
    expect(screen.getByLabelText(/Claim/)).toHaveAttribute("aria-invalid", "true");
  });

  it("saves a new claim with a linked source, a relation and a quote", async () => {
    const user = userEvent.setup();
    const project = projectFixture();
    const { store } = renderWithApp(<ClaimDialog open project={project} claim={null} onClose={() => {}} />, {
      state: makeState({ projects: [project], activeProjectId: project.id }),
    });

    const claimField = await screen.findByLabelText(/^Claim/);
    await user.type(claimField, "Grid draw fell by 38% over the summer period.");
    await user.selectOptions(screen.getByLabelText(/Link a source/i), "src_a");
    await user.click(screen.getByRole("button", { name: "Link source" }));
    await user.type(screen.getByLabelText(/Quote from the source/i), "Median draw fell 38%.");
    await user.click(screen.getByRole("button", { name: "Add claim" }));

    await waitFor(async () => {
      const saved = await store.load();
      const claim = saved?.projects[0]?.claims[0];
      expect(claim?.text).toContain("Grid draw fell by 38%");
      expect(claim?.links).toHaveLength(1);
      expect(claim?.links[0]?.relation).toBe("supports");
      expect(claim?.links[0]?.quote).toBe("Median draw fell 38%.");
    });
  });

  it("warns when the sources recorded for a claim conflict", async () => {
    const project = projectFixture();
    const claim = makeClaim({ text: "Payback arrived within four years." }, NOW);
    claim.links.push(
      makeLink({ sourceId: "src_a", relation: "supports", quote: "Four years." }, NOW),
      makeLink({ sourceId: "src_b", relation: "contradicts", quote: "Seven years." }, NOW),
    );
    renderWithApp(<ClaimDialog open project={project} claim={claim} onClose={() => {}} />);

    expect(await screen.findByText(/These sources conflict/i)).toBeInTheDocument();
    expect(screen.getByText(/Record a decision above/i)).toBeInTheDocument();
  });

  it("tells the reviewer when a linked source has no evidence attached", async () => {
    const project = projectFixture();
    const claim = makeClaim({ text: "A claim with an empty source link." }, NOW);
    claim.links.push(makeLink({ sourceId: "src_a", relation: "supports", quote: "", locator: "" }, NOW));
    renderWithApp(<ClaimDialog open project={project} claim={claim} onClose={() => {}} />);
    expect(
      await screen.findByText(/No quote, locator or file is attached for this source/i),
    ).toBeInTheDocument();
  });

  it("changes review status through the radio group", async () => {
    const user = userEvent.setup();
    const project = projectFixture();
    const claim = makeClaim({ text: "A claim to accept after review." }, NOW);
    project.claims.push(claim);
    const { store } = renderWithApp(<ClaimDialog open project={project} claim={claim} onClose={() => {}} />, {
      state: makeState({ projects: [project], activeProjectId: project.id }),
    });

    await user.click(await screen.findByRole("radio", { name: "Accepted" }));
    await user.click(screen.getByRole("button", { name: "Save claim" }));

    await waitFor(async () => {
      const saved = await store.load();
      expect(saved?.projects[0]?.claims[0]?.status).toBe("accepted");
      expect(saved?.projects[0]?.claims[0]?.reviewedAt).toBe(NOW);
    });
  });
});
