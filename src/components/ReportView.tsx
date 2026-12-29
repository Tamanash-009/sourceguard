"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useApp } from "@/state/AppProvider";
import { buildReport, reportFileName, toCsv, toJson, toMarkdown } from "@/domain/report";
import { RELATION_LABEL, REVIEW_STATUS_LABEL } from "@/domain/types";
import { downloadText } from "@/lib/download";
import { EmptyState, ErrorState, LoadingState } from "./States";

export function ReportView() {
  const params = useSearchParams();
  const projectId = params.get("p");
  const { state, status, error, retryLoad, notify } = useApp();
  const [generatedAt] = useState(() => new Date().toISOString());

  const project = state.projects.find((item) => item.id === projectId) ?? null;
  const model = useMemo(() => (project ? buildReport(project, generatedAt) : null), [project, generatedAt]);

  if (status === "loading") return <LoadingState label="Building the report" />;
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
  if (!project || !model) {
    return (
      <div className="page">
        <EmptyState
          icon="file"
          title="No review to report on"
          body={<p>Open a review first, then build its report from there.</p>}
          actions={
            <Link className="button button--primary" href="/">
              Back to reviews
            </Link>
          }
        />
      </div>
    );
  }

  const s = model.summary;

  return (
    <div className="page page--report">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Reviews</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/workspace/?p=${project.id}`}>{project.title}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Report</span>
      </nav>

      <header className="reporthead">
        <div>
          <p className="eyebrow">Evidence report</p>
          <h1 className="reporthead__title">{model.title}</h1>
          <p className="reporthead__meta">
            {model.documentTitle || "No document named"} · Reviewer: {model.reviewer || "not recorded"} ·
            Generated {new Date(model.generatedAt).toLocaleString()}
          </p>
        </div>
        <div className="reporthead__actions">
          <button
            type="button"
            className="button button--primary button--small"
            onClick={() => {
              downloadText(
                reportFileName(project, "md", model.generatedAt),
                toMarkdown(model),
                "text/markdown",
              );
              notify("Markdown report downloaded.", "success");
            }}
          >
            Download Markdown
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => {
              downloadText(reportFileName(project, "csv", model.generatedAt), toCsv(model), "text/csv");
              notify("CSV downloaded.", "success");
            }}
          >
            CSV
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => {
              downloadText(
                reportFileName(project, "json", model.generatedAt),
                toJson(project),
                "application/json",
              );
              notify("Project file downloaded.", "success");
            }}
          >
            Project JSON
          </button>
          <button type="button" className="button button--quiet button--small" onClick={() => window.print()}>
            Print
          </button>
        </div>
      </header>

      <p className="honesty" role="note">
        <strong>Read this first.</strong> This report records what a reviewer entered. SourceGuard did not
        open a single link, did not check that any source exists, and made no judgement about whether a
        source supports a claim. “Backed” means evidence was attached by hand, not that the claim is true.
      </p>

      <section className="report-summary" aria-labelledby="report-summary-heading">
        <h2 className="section__title" id="report-summary-heading">
          Summary
        </h2>
        <dl className="report-stats">
          <div className="report-stat report-stat--hero">
            <dt>Backed claims</dt>
            <dd>
              {s.backed}
              <span className="report-stat__of">/{s.claims}</span>
              <span className="report-stat__pct">{s.backedPct}%</span>
            </dd>
          </div>
          <div className="report-stat">
            <dt>No source</dt>
            <dd>{s.noSource}</dd>
          </div>
          <div className="report-stat">
            <dt>Sources conflict</dt>
            <dd>{s.conflicts}</dd>
          </div>
          <div className="report-stat">
            <dt>Evidence not attached</dt>
            <dd>{s.evidenceMissing}</dd>
          </div>
          <div className="report-stat">
            <dt>Contradicted only</dt>
            <dd>{s.contradictedOnly}</dd>
          </div>
          <div className="report-stat">
            <dt>Not reviewed</dt>
            <dd>{s.unreviewed}</dd>
          </div>
          <div className="report-stat">
            <dt>Sources</dt>
            <dd>{s.sources}</dd>
          </div>
          <div className="report-stat">
            <dt>Attached files</dt>
            <dd>{s.attachments}</dd>
          </div>
        </dl>
        <p className="report-note">
          A claim counts as backed when it has a linked source, at least one attached quote, locator or
          file, and no conflict, contradiction-only, unclear-only, missing-evidence or dangling-source
          flag. Backed is a record of evidence, not a finding of truth.
        </p>
      </section>

      <section aria-labelledby="ledger-heading">
        <h2 className="section__title" id="ledger-heading">
          Claim ledger
        </h2>
        <div className="table-wrap">
          <table className="ledger">
            <caption className="sr-only">
              Every claim with its review status, source counts, evidence state and flags
            </caption>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Claim</th>
                <th scope="col">Review</th>
                <th scope="col">S / C / U</th>
                <th scope="col">Flags</th>
              </tr>
            </thead>
            <tbody>
              {model.rows.map((row) => (
                <tr key={row.claimId}>
                  <td className="ledger__num">{row.index}</td>
                  <td>
                    <span className="ledger__claim">{row.text}</span>
                    {row.section ? <span className="ledger__section">{row.section}</span> : null}
                  </td>
                  <td>{REVIEW_STATUS_LABEL[row.status]}</td>
                  <td className="ledger__num">
                    {row.sources.filter((source) => source.relation === "supports").length} /{" "}
                    {row.sources.filter((source) => source.relation === "contradicts").length} /{" "}
                    {row.sources.filter((source) => source.relation === "unclear").length}
                  </td>
                  <td>
                    {row.flagLabels.length > 0 ? (
                      <ul className="ledger__flags">
                        {row.flagLabels.map((label) => (
                          <li key={label}>{label}</li>
                        ))}
                      </ul>
                    ) : (
                      <span className="ledger__none">None</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="detail-heading">
        <h2 className="section__title" id="detail-heading">
          Claim detail
        </h2>
        <ol className="report-claims">
          {model.rows.map((row) => (
            <li key={row.claimId} className="report-claim">
              <h3 className="report-claim__title">
                <span className="report-claim__num">{row.index}.</span> {row.text}
              </h3>
              <p className="report-claim__meta">
                {row.section ? `${row.section} · ` : ""}
                {REVIEW_STATUS_LABEL[row.status]}
                {row.flagLabels.length > 0 ? ` · ${row.flagLabels.join(", ")}` : ""}
              </p>
              {row.sources.length === 0 ? (
                <p className="report-claim__nosource">No source linked.</p>
              ) : (
                <ul className="report-sources">
                  {row.sources.map((source, index) => (
                    <li key={`${row.claimId}-${index}`} className="report-source">
                      <p className="report-source__head">
                        <span className={`relation relation--${source.relation}`}>
                          {RELATION_LABEL[source.relation]}
                        </span>
                        <span className="report-source__title">{source.title}</span>
                        <span className="report-source__kind">{source.kind}</span>
                      </p>
                      {source.url ? <p className="report-source__url">URL as recorded: {source.url}</p> : null}
                      {source.locator ? <p className="report-source__locator">Locator: {source.locator}</p> : null}
                      {source.quote ? <blockquote className="report-source__quote">{source.quote}</blockquote> : null}
                      {source.attachments.map((attachment) => (
                        <p key={attachment.fileName} className="report-source__file">
                          Attached: {attachment.fileName} · sha256 {attachment.sha256 || "not recorded"}
                        </p>
                      ))}
                      {!source.quote && !source.locator && source.attachments.length === 0 ? (
                        <p className="report-source__missing">No quote, locator or file attached.</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
              {row.resolution ? (
                <p className="report-claim__decision">
                  <strong>Reviewer decision:</strong> {row.resolution}
                </p>
              ) : null}
              {row.reviewerNote ? (
                <p className="report-claim__note">
                  <strong>Note:</strong> {row.reviewerNote}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="conflicts-heading">
        <h2 className="section__title" id="conflicts-heading">
          Conflicts to resolve
        </h2>
        {model.conflicts.length === 0 ? (
          <p className="report-empty">No claim has both a supporting and a contradicting source recorded.</p>
        ) : (
          <ul className="report-conflicts">
            {model.conflicts.map((row) => (
              <li key={row.claimId} className="report-conflict">
                <p className="report-conflict__claim">
                  Claim {row.index}: {row.text}
                </p>
                <p className="report-conflict__line">
                  Contradicting:{" "}
                  {row.sources
                    .filter((source) => source.relation === "contradicts")
                    .map((source) => source.title)
                    .join("; ")}
                </p>
                <p className="report-conflict__line">
                  Supporting:{" "}
                  {row.sources
                    .filter((source) => source.relation === "supports")
                    .map((source) => source.title)
                    .join("; ")}
                </p>
                {row.resolution ? (
                  <p className="report-conflict__decision">Decision: {row.resolution}</p>
                ) : (
                  <p className="report-conflict__open">No reviewer decision recorded.</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="limits-heading">
        <h2 className="section__title" id="limits-heading">
          What this report does not establish
        </h2>
        <ul className="limits">
          {model.limits.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="library-heading">
        <h2 className="section__title" id="library-heading">
          Source library
        </h2>
        <ul className="report-library">
          {model.library.map((source) => (
            <li key={source.id} className="report-library__item">
              <p className="report-library__title">{source.title}</p>
              <p className="report-library__meta">
                {source.publisher || "Publisher not recorded"}
                {source.publishedOn ? ` · published ${source.publishedOn}` : ""}
                {source.accessedOn ? ` · checked ${source.accessedOn}` : ""}
              </p>
              {source.url ? <p className="report-library__url">URL as recorded: {source.url}</p> : null}
              {source.note ? <p className="report-library__note">{source.note}</p> : null}
              {source.attachments.length > 0 ? (
                <ul className="report-library__files">
                  {source.attachments.map((attachment) => (
                    <li key={attachment.id}>
                      {attachment.fileName} · sha256 {attachment.sha256 || "not recorded"}
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <p className="report-foot">
        Produced by SourceGuard, a local-first checklist. It records and exposes; it does not verify.
      </p>
    </div>
  );
}
