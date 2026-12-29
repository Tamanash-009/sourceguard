import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DashboardView } from "@/components/DashboardView";
import { renderWithApp } from "../helpers";

describe("DashboardView", () => {
  it("shows a real empty state before any review exists", async () => {
    renderWithApp(<DashboardView />);
    expect(await screen.findByRole("heading", { name: "No reviews yet" })).toBeInTheDocument();
    expect(screen.getByText(/No reviews yet/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "What the flags mean" })).toBeInTheDocument();
  });

  it("states the limits of the tool on the landing screen", async () => {
    renderWithApp(<DashboardView />);
    expect(await screen.findByText(/It does not open, fetch, screenshot or archive a link/i)).toBeInTheDocument();
    expect(screen.getByText(/It does not send anything anywhere/i)).toBeInTheDocument();
  });

  it("loads the sample review and lists it with its counts", async () => {
    const user = userEvent.setup();
    const { store } = renderWithApp(<DashboardView />);
    const buttons = await screen.findAllByRole("button", { name: /Open the sample review/i });
    await user.click(buttons[0]!);
    await waitFor(async () => {
      const saved = await store.load();
      expect(saved?.projects).toHaveLength(1);
    });
    const titles = await screen.findAllByText(/Rooftop solar pilot/i);
    expect(titles.length).toBeGreaterThan(0);
    expect(screen.getByText(/Reviews on this device/i)).toBeInTheDocument();
  });

  it("creates an empty review from the dialog", async () => {
    const user = userEvent.setup();
    const { store } = renderWithApp(<DashboardView />);
    await user.click((await screen.findAllByRole("button", { name: "Start a review" }))[0]!);
    const nameField = await screen.findByLabelText(/Review name/i);
    await user.type(nameField, "Board minutes check");
    await user.click(screen.getByRole("button", { name: "Create review" }));
    await waitFor(async () => {
      const saved = await store.load();
      expect(saved?.projects[0]?.title).toBe("Board minutes check");
    });
  });
});
