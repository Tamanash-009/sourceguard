import type { ReactElement, ReactNode } from "react";
import { render, type RenderResult } from "@testing-library/react";
import { AppProvider } from "@/state/AppProvider";
import { createMemoryStore } from "@/storage/store";
import type { AppState } from "@/domain/types";
import { emptyState } from "@/domain/project";

export const FIXED_NOW = "2026-03-14T09:30:00.000Z";

export function renderWithApp(
  ui: ReactElement,
  options: { state?: AppState } = {},
): RenderResult & { store: ReturnType<typeof createMemoryStore> } {
  const store = createMemoryStore(options.state ?? emptyState());
  const result = render(
    <AppProvider store={store} clock={() => FIXED_NOW} fallback={<div>loading</div>}>
      {ui as ReactNode}
    </AppProvider>,
  );
  return { ...result, store };
}

export function makeState(partial: Partial<AppState> = {}): AppState {
  return { ...emptyState(), ...partial };
}
