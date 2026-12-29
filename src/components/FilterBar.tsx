"use client";

import type { Summary } from "@/domain/analysis";

export type FilterId = "all" | "attention" | "no-source" | "conflict" | "unreviewed" | "accepted";

export const FILTERS: { id: FilterId; label: string }[] = [
  { id: "all", label: "All claims" },
  { id: "attention", label: "Needs attention" },
  { id: "no-source", label: "No source" },
  { id: "conflict", label: "Conflict" },
  { id: "unreviewed", label: "Not reviewed" },
  { id: "accepted", label: "Accepted" },
];

export function FilterBar({
  filter,
  onFilter,
  search,
  onSearch,
  counts,
  resultCount,
}: {
  filter: FilterId;
  onFilter: (filter: FilterId) => void;
  search: string;
  onSearch: (value: string) => void;
  counts: Record<FilterId, number>;
  resultCount: number;
}) {
  return (
    <div className="filterbar">
      <div className="filterbar__search">
        <label className="sr-only" htmlFor="claim-search">
          Search claims
        </label>
        <svg className="filterbar__icon" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
          <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M13 13l4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        <input
          id="claim-search"
          className="input input--search"
          type="search"
          value={search}
          placeholder="Search claims, sections, notes"
          onChange={(event) => onSearch(event.target.value)}
        />
      </div>
      <div className="filterbar__chips" role="group" aria-label="Filter claims">
        {FILTERS.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`chip${filter === option.id ? " is-active" : ""}`}
            aria-pressed={filter === option.id}
            onClick={() => onFilter(option.id)}
          >
            {option.label}
            <span className="chip__count">{counts[option.id]}</span>
          </button>
        ))}
      </div>
      <p className="filterbar__result" aria-live="polite">
        {resultCount} {resultCount === 1 ? "claim" : "claims"} shown
      </p>
    </div>
  );
}

export function filterCounts(summary: Summary): Record<FilterId, number> {
  return {
    all: summary.claims,
    attention: summary.needsAttention,
    "no-source": summary.noSource,
    conflict: summary.conflicts,
    unreviewed: summary.unreviewed,
    accepted: summary.byStatus.accepted,
  };
}
