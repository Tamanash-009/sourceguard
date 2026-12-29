"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useApp } from "@/state/AppProvider";
import { analyzeClaim, summarize } from "@/domain/analysis";
import { SOURCE_KIND_LABEL, type Claim, type Source } from "@/domain/types";
import { ClaimCard } from "./ClaimCard";
import { ClaimDialog } from "./ClaimDialog";
import { ConfirmDialog } from "./ConfirmDialog";
import { CoverageMeter } from "./CoverageMeter";
import { Dialog } from "./Dialog";
import { FilterBar, filterCounts, type FilterId } from "./FilterBar";
import { SourceDialog } from "./SourceDialog";
import { EmptyState, ErrorState, LoadingState } from "./States";
import { formatBytes } from "@/lib/attachment";

export function WorkspaceView() {
  const params = useSearchParams();
  const projectId = params.get("p");
  const { state, status, error, dispatch, retryLoad, notify } = useApp();
  const [filter, setFilter] = useState<FilterId>("all");
  const [search, setSearch] = useState("");
  const [claimDialog, setClaimDialog] = useState<{ open: boolean; claim: Claim | null }>({
    open: false,
    claim: null,
  });
  const [sourceDialog, setSourceDialog] = useState<{ open: boolean; source: Source | null }>({
    open: false,
    source: null,
  });
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [documentTitle, setDocumentTitle] = useState("");
  const [reviewer, setReviewer] = useState("");
  const [pendingDeleteClaim, setPendingDeleteClaim] = useState<Claim | null>(null);
  const [pendingDeleteSource, setPendingDeleteSource] = useState<Source | null>(null);
  const [logOpen, setLogOpen] = useState(false);

  const project = state.projects.find((item) => item.id === projectId) ?? null;
  const { summary, analyses } = useMemo(
    () => (project ? summarize(project) : { summary: null, analyses: [] }),
    [project],
  );

  const visibleClaims = useMemo(() => {
    if (!project) return [];
    const query = search.trim().toLowerCase();
    return project.claims.filter((claim, index) => {
      const analysis = analyses[index] ?? analyzeClaim(claim, project.sources);
      if (query) {
        const haystack =
          `${claim.text} ${claim.section} ${claim.reviewerNote} ${claim.resolution}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      switch (filter) {
        case "attention":
          return analysis.needsAttention;
        case "no-source":
          return analysis.flags.includes("no-source");
        case "conflict":
          return analysis.flags.includes("conflict");
        case "unreviewed":
          return claim.status === "unreviewed";
        case "accepted":
          return claim.status === "accepted";
        default:
          return true;
      }
    });
  }, [project, analyses, filter, search]);

  if (status === "loading") return <LoadingState label="Reading this review from your device" />;
  if (status === "error") {
    return (
      <ErrorState
        title="Could not read local storage"
        message={error ?? "This browser refused access to its local database."}
        action={
          <button type="button" className="button button--primary" onClick={retryLoad}>
            Try again
          </button>
        }
      />
    );
  }
  if (!project || !summary) {
    return (
      <div className="page">
        <EmptyState
          icon="file"
          title="That review is not on this device"
          body={
            <p>
              SourceGuard keeps reviews in the browser you created them in. If you opened this link on
              another device, or cleared site data, the review is not here. Import a project file to
              restore one.
            </p>
          }
          actions={
            <Link className="button button--primary" href="/">
              Back to reviews
            </Link>
          }
        />
      </div>
    );
  }

  const counts = filterCounts(summary);

  return (
    <div className="page page--workspace">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Reviews</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{project.title}</span>
      </nav>

      <header className="projhead">
        <div className="projhead__main">
          <div className="projhead__titles">
            <h1 className="projhead__title">{project.title}</h1>
            <p className="projhead__doc">
              {project.documentTitle || "No document named"}
              {project.reviewer ? ` · Reviewer: ${project.reviewer}` : ""}
            </p>
            <p className="projhead__meta">
              {summary.claims} {summary.claims === 1 ? "claim" : "claims"} · {summary.sources}{" "}
              {summary.sources === 1 ? "source" : "sources"} · {summary.attachments}{" "}
              {summary.attachments === 1 ? "attached file" : "attached files"} · updated{" "}
              {new Date(project.updatedAt).toLocaleString()}
            </p>
          </div>
          <div className="projhead__actions">
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => {
                setTitle(project.title);
                setDocumentTitle(project.documentTitle);
                setReviewer(project.reviewer);
                setDetailsOpen(true);
              }}
            >
              Edit details
            </button>
            <Link className="button button--ghost button--small" href={`/report/?p=${project.id}`}>
              Open report
            </Link>
            <button
              type="button"
              className="button button--primary button--small"
              onClick={() => setClaimDialog({ open: true, claim: null })}
            >
              Add claim
            </button>
          </div>
        </div>
      </header>

      <section className="statstrip" aria-label="Review summary">
        <div className="statstrip__meter">
          <CoverageMeter value={summary.backedPct} backed={summary.backed} total={summary.claims} />
        </div>
        <dl className="stats">
          <div className="stat">
            <dt>Claims</dt>
            <dd>{summary.claims}</dd>
          </div>
          <div className="stat stat--critical">
            <dt>No source</dt>
            <dd>{summary.noSource}</dd>
          </div>
          <div className="stat stat--critical">
            <dt>Conflicts</dt>
            <dd>{summary.conflicts}</dd>
          </div>
          <div className="stat stat--warning">
            <dt>Not reviewed</dt>
            <dd>{summary.unreviewed}</dd>
          </div>
        </dl>
      </section>

      <FilterBar
        filter={filter}
        onFilter={setFilter}
        search={search}
        onSearch={setSearch}
        counts={counts}
        resultCount={visibleClaims.length}
      />

      {project.claims.length === 0 ? (
        <EmptyState
          title="No claims yet"
          body={
            <p>
              Add the first claim from the document. Type it as it appears, then link the source that is
              supposed to back it. Nothing is imported or extracted automatically.
            </p>
          }
          actions={
            <button
              type="button"
              className="button button--primary"
              onClick={() => setClaimDialog({ open: true, claim: null })}
            >
              Add the first claim
            </button>
          }
        />
      ) : visibleClaims.length === 0 ? (
        <EmptyState
          icon="search"
          title="Nothing matches this filter"
          body={
            <p>
              No claim in this review matches {search ? `“${search}”` : "the selected filter"}. Clear the
              filter to see all {summary.claims} claims.
            </p>
          }
          actions={
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setFilter("all");
                setSearch("");
              }}
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <ul className="claimlist">
          {visibleClaims.map((claim) => {
            const index = project.claims.findIndex((item) => item.id === claim.id);
            const analysis = analyses[index] ?? analyzeClaim(claim, project.sources);
            return (
              <ClaimCard
                key={claim.id}
                claim={claim}
                index={index + 1}
                analysis={analysis}
                onOpen={() => setClaimDialog({ open: true, claim })}
              />
            );
          })}
        </ul>
      )}

      <div className="workspace-grid">
        <section className="panel" aria-labelledby="sources-heading">
          <div className="panel__head">
            <h2 className="panel__title" id="sources-heading">
              Source library
            </h2>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setSourceDialog({ open: true, source: null })}
            >
              Add source
            </button>
          </div>
          {project.sources.length === 0 ? (
            <p className="panel__empty">
              No sources yet. A source is anything you are relying on: a report, a dataset, a note, an
              interview.
            </p>
          ) : (
            <ul className="sourcelist">
              {project.sources.map((source) => {
                const linkedClaims = project.claims.filter((claim) =>
                  claim.links.some((link) => link.sourceId === source.id),
                ).length;
                return (
                  <li key={source.id} className="sourcelist__item">
                    <div className="sourcelist__body">
                      <p className="sourcelist__title">{source.title}</p>
                      <p className="sourcelist__meta">
                        {SOURCE_KIND_LABEL[source.kind]}
                        {source.publisher ? ` · ${source.publisher}` : ""}
                        {source.accessedOn ? ` · checked ${source.accessedOn}` : ""}
                      </p>
                      {source.url ? (
                        <p className="sourcelist__url" title={source.url}>
                          {source.url}
                        </p>
                      ) : (
                        <p className="sourcelist__url sourcelist__url--none">No URL recorded</p>
                      )}
                      <p className="sourcelist__links">
                        Used by {linkedClaims} {linkedClaims === 1 ? "claim" : "claims"}
                        {source.attachments.length > 0
                          ? ` · ${source.attachments.length} attached (${formatBytes(
                              source.attachments.reduce((total, item) => total + item.byteSize, 0),
                            )})`
                          : " · nothing attached"}
                      </p>
                    </div>
                    <div className="sourcelist__actions">
                      <button
                        type="button"
                        className="button button--quiet button--small"
                        onClick={() => setSourceDialog({ open: true, source })}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="button button--quiet button--small"
                        onClick={() => setPendingDeleteSource(source)}
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="panel" aria-labelledby="log-heading">
          <div className="panel__head">
            <h2 className="panel__title" id="log-heading">
              Review trail
            </h2>
            <button
              type="button"
              className="button button--quiet button--small"
              onClick={() => setLogOpen((open) => !open)}
              aria-expanded={logOpen}
            >
              {logOpen ? "Hide" : `Show all ${project.log.length}`}
            </button>
          </div>
          <p className="panel__note">
            Append-only. It records what changed and when, so a handover can be checked.
          </p>
          <ol className="loglist">
            {(logOpen ? [...project.log].reverse() : [...project.log].reverse().slice(0, 6)).map(
              (entry) => (
                <li key={entry.id} className="loglist__item">
                  <span className="loglist__time">
                    {new Date(entry.at).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span className="loglist__detail">{entry.detail}</span>
                </li>
              ),
            )}
          </ol>
        </section>
      </div>

      <div className="stickybar">
        <span className="stickybar__text">
          {summary.needsAttention} {summary.needsAttention === 1 ? "claim needs" : "claims need"} attention
        </span>
        <div className="stickybar__actions">
          <Link className="button button--ghost button--small" href={`/report/?p=${project.id}`}>
            Report
          </Link>
          <button
            type="button"
            className="button button--primary button--small"
            onClick={() => setClaimDialog({ open: true, claim: null })}
          >
            Add claim
          </button>
        </div>
      </div>

      {claimDialog.open ? (
        <ClaimDialog
          key={claimDialog.claim?.id ?? "new"}
          open={claimDialog.open}
          project={project}
          claim={claimDialog.claim}
          onClose={() => setClaimDialog({ open: false, claim: null })}
        />
      ) : null}

      {sourceDialog.open ? (
        <SourceDialog
          key={sourceDialog.source?.id ?? "new-source"}
          open={sourceDialog.open}
          project={project}
          source={sourceDialog.source}
          onClose={() => setSourceDialog({ open: false, source: null })}
        />
      ) : null}

      <Dialog
        open={detailsOpen}
        title="Review details"
        onClose={() => setDetailsOpen(false)}
        footer={
          <div className="dialog__actions">
            <span className="dialog__hint">Recorded on this device only.</span>
            <div className="dialog__buttons">
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setDetailsOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button button--primary"
                onClick={() => {
                  dispatch({
                    type: "rename-project",
                    projectId: project.id,
                    title,
                    documentTitle,
                    reviewer,
                  });
                  setDetailsOpen(false);
                  notify("Review details saved.", "success");
                }}
              >
                Save details
              </button>
            </div>
          </div>
        }
      >
        <div className="form">
          <div className="field">
            <label className="field__label" htmlFor="edit-title">
              Review name
            </label>
            <input
              id="edit-title"
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="edit-document">
              Document being checked
            </label>
            <input
              id="edit-document"
              className="input"
              value={documentTitle}
              onChange={(event) => setDocumentTitle(event.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="edit-reviewer">
              Reviewer name
            </label>
            <input
              id="edit-reviewer"
              className="input"
              value={reviewer}
              onChange={(event) => setReviewer(event.target.value)}
            />
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={pendingDeleteClaim !== null}
        title="Remove this claim?"
        body={`“${pendingDeleteClaim?.text ?? ""}” and its links will be removed from this review. The trail will record the removal.`}
        confirmLabel="Remove claim"
        onCancel={() => setPendingDeleteClaim(null)}
        onConfirm={() => {
          if (pendingDeleteClaim) {
            dispatch({ type: "delete-claim", projectId: project.id, claimId: pendingDeleteClaim.id });
            notify("Claim removed.", "info");
          }
          setPendingDeleteClaim(null);
        }}
      />

      <ConfirmDialog
        open={pendingDeleteSource !== null}
        title="Remove this source?"
        body={`“${pendingDeleteSource?.title ?? ""}” will be removed from the library, and every link to it will be cleared. Claims that relied on it will be flagged again.`}
        confirmLabel="Remove source"
        onCancel={() => setPendingDeleteSource(null)}
        onConfirm={() => {
          if (pendingDeleteSource) {
            dispatch({
              type: "delete-source",
              projectId: project.id,
              sourceId: pendingDeleteSource.id,
            });
            notify("Source removed.", "info");
          }
          setPendingDeleteSource(null);
        }}
      />
    </div>
  );
}
