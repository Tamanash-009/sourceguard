import { describe, expect, it } from "vitest";
import { createIndexedDbStore, createMemoryStore } from "@/storage/store";
import { emptyState, makeProject, reduce } from "@/domain/project";

const NOW = "2026-03-14T09:30:00.000Z";

describe("memory store", () => {
  it("returns nothing before the first save", async () => {
    expect(await createMemoryStore().load()).toBeNull();
  });

  it("round-trips state", async () => {
    const store = createMemoryStore();
    const project = makeProject({ title: "Saved", documentTitle: "", reviewer: "" }, NOW);
    const state = reduce(emptyState(), { type: "create-project", project }, NOW);
    await store.save(state);
    const loaded = await store.load();
    expect(loaded?.projects[0]?.title).toBe("Saved");
  });

  it("clears on request", async () => {
    const store = createMemoryStore();
    await store.save(emptyState());
    await store.clear();
    expect(await store.load()).toBeNull();
  });
});

describe("IndexedDB store", () => {
  it("persists a project across two store instances", async () => {
    const first = createIndexedDbStore();
    const project = makeProject({ title: "Durable", documentTitle: "D", reviewer: "R" }, NOW);
    const state = reduce(emptyState(), { type: "create-project", project }, NOW);
    await first.save(state);

    const second = createIndexedDbStore();
    const loaded = await second.load();
    expect(loaded?.projects[0]?.title).toBe("Durable");
    expect(loaded?.activeProjectId).toBe(project.id);
  });

  it("keeps the most recent write", async () => {
    const store = createIndexedDbStore();
    const one = makeProject({ title: "First", documentTitle: "", reviewer: "" }, NOW);
    const two = makeProject({ title: "Second", documentTitle: "", reviewer: "" }, NOW);
    let state = reduce(emptyState(), { type: "create-project", project: one }, NOW);
    await store.save(state);
    state = reduce(state, { type: "create-project", project: two }, NOW);
    await store.save(state);
    const loaded = await store.load();
    expect(loaded?.projects.map((project) => project.title)).toEqual(["First", "Second"]);
  });
});
