"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useApp } from "@/state/AppProvider";
import { newId } from "@/domain/id";
import { makeProject, parseProjectFile } from "@/domain/project";
import { createSampleProject } from "@/domain/sample";
import { summarize } from "@/domain/analysis";
import { sha256Text } from "@/lib/hash";
import { Dialog } from "./Dialog";
import { EmptyState, ErrorState, LoadingState } from "./States";
import { FLAG_META, FLAG_IDS } from "@/domain/analysis";

export function DashboardView() {
  const { state, status, error, dispatch, notify, retryLoad, now, storeKind, persistenceWarning } =
    useApp();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [documentTitle, setDocumentTitle] = useState("");
  const [reviewer, setReviewer] = useState("");
  const [busy, setBusy] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const projects = state.projects;

  async function loadSample() {
    setBusy(true);
    try {
      const project = await createSampleProject({ now: now(), hash: sha256Text });
      dispatch({ type: "create-project", project });
      notify("Sample review loaded. Every name and figure in it is invented.", "success");
    } finally {
      setBusy(false);
    }
  }

  async function onImport(file: File | undefined) {
    if (!file) return;
    setImportError(null);
    if (fileRef.current) fileRef.current.value = "";
    if (file.size > 20 * 1024 * 1024) {
      setImportError("Project files must be 20 MB or smaller.");
      return;
    }
    let text: string;
    try { text = await file.text(); } catch { setImportError("That file could not be read."); return; }
    const result = parseProjectFile(text);
    if (!result.ok || !result.project) {
      setImportError(result.error ?? "That file could not be read.");
      return;
    }
    const project = state.projects.some((item) => item.id === result.project!.id)
      ? { ...result.project, id: newId("prj") } : result.project;
    dispatch({ type: "import-project", project });
    router.push(`/workspace/?p=${encodeURIComponent(project.id)}`);
    notify(
      result.warnings.length > 0
        ? `Imported with ${result.warnings.length} warning(s). ${result.warnings[0] ?? ""}`
        : "Project imported.",
      result.warnings.length > 0 ? "warning" : "success",
    );
    if (fileRef.current) fileRef.current.value = "";
  }

  if (status === "loading") return <LoadingState />;

  if (status === "error") {
    return (
      <ErrorState
        title="Local storage could not be opened"
        message={`${error ?? "This browser refused access to its local database."} Nothing has been lost: SourceGuard has not written anything yet.`}
        action={
          <button type="button" className="button button--primary" onClick={retryLoad}>
            Try again
          </button>
        }
      />
    );
  }

  return (
    <div className="page">
      <section className="hero">
        <div className="hero__text">
          <p className="eyebrow">Local-first citation review</p>
          <h1 className="hero__title">
            Every claim, the source behind it, and an honest list of what is missing.
          </h1>
          <p className="hero__lede">
            SourceGuard is a checklist, not a checker. You type each claim, link the sources you have,
            and attach the evidence by hand. It flags what has no source and what has sources that
            disagree. It never fetches a link, scores a source or decides whether a claim is true.
          </p>
          <div className="hero__actions">
            <button type="button" className="button button--primary" onClick={() => setCreating(true)}>
              Start a review
            </button>
            <button type="button" className="button button--ghost" onClick={() => void loadSample()} disabled={busy}>
              {busy ? "Building the sample…" : "Open the sample review"}
            </button>
            <input
              ref={fileRef}
              id="import-project"
              className="visually-hidden-input"
              type="file"
              accept="application/json,.json"
              onChange={(event) => void onImport(event.target.files?.[0])}
            />
            <label className="button button--quiet" htmlFor="import-project">
              Import a project file
            </label>
          </div>
          {importError ? (
            <p className="inline-hint inline-hint--critical" role="alert">
              {importError}
            </p>
          ) : null}
          {persistenceWarning ? (
            <p className="inline-hint inline-hint--warning" role="status">
              {persistenceWarning}
            </p>
          ) : null}
        </div>

        <aside className="hero__panel" aria-labelledby="hero-panel-title">
          <h2 className="hero__panel-title" id="hero-panel-title">
            What the flags mean
          </h2>
          <ul className="legend">
            {FLAG_IDS.map((flag) => (
              <li key={flag} className="legend__item">
                <span className={`flag flag--${FLAG_META[flag].tone}`}>
                  <span className="flag__dot" aria-hidden="true" />
                  {FLAG_META[flag].label}
                </span>
                <span className="legend__text">{FLAG_META[flag].explain}</span>
              </li>
            ))}
          </ul>
          <p className="hero__panel-foot">
            Every flag is arithmetic over what you recorded. No model, no network, no opinion.
          </p>
        </aside>
      </section>

      <section className="section" aria-labelledby="reviews-heading">
        <div className="section__head">
          <h2 className="section__title" id="reviews-heading">
            Reviews on this device
          </h2>
          <span className="section__meta">
            {projects.length} {projects.length === 1 ? "review" : "reviews"} ·{" "}
            {storeKind === "indexeddb" ? "stored in IndexedDB" : "in memory"}
          </span>
        </div>

        {projects.length === 0 ? (
          <EmptyState
            title="No reviews yet"
            body={
              <>
                <p>
                  A review is one document and the claims you pulled out of it. Start with the sample if
                  you want to see how a flagged claim looks, or start empty and add your first claim.
                </p>
              </>
            }
            actions={
              <>
                <button type="button" className="button button--primary" onClick={() => setCreating(true)}>
                  Start a review
                </button>
                <button type="button" className="button button--ghost" onClick={() => void loadSample()}>
                  Open the sample review
                </button>
              </>
            }
          />
        ) : (
          <ul className="projectgrid">
            {projects.map((project) => {
              const { summary } = summarize(project);
              return (
                <li key={project.id} className="projectcard">
                  <div className="projectcard__top">
                    <h3 className="projectcard__title">{project.title}</h3>
                    {project.sample ? <span className="tag tag--sample">Sample</span> : null}
                  </div>
                  <p className="projectcard__doc">{project.documentTitle || "No document named"}</p>
                  <dl className="projectcard__stats">
                    <div>
                      <dt>Claims</dt>
                      <dd>{summary.claims}</dd>
                    </div>
                    <div>
                      <dt>Backed</dt>
                      <dd>{summary.backed}</dd>
                    </div>
                    <div>
                      <dt>Flags</dt>
                      <dd>{summary.needsAttention}</dd>
                    </div>
                  </dl>
                  <div className="projectcard__foot">
                    <span className="projectcard__date">
                      Updated {new Date(project.updatedAt || project.createdAt).toLocaleDateString()}
                    </span>
                    <Link className="button button--primary button--small" href={`/workspace/?p=${project.id}`}>
                      Open review
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="section section--split" aria-labelledby="limits-heading">
        <div className="prose">
          <h2 id="limits-heading">What SourceGuard will not do</h2>
          <p>
            These are limits, not settings. There is no switch that turns any of them on, because the
            tool would then be making a judgement it cannot defend.
          </p>
          <ul className="bullets">
            <li>It does not open, fetch, screenshot or archive a link. A URL is text you typed.</li>
            <li>It does not extract claims from a document. You choose what counts as a claim.</li>
            <li>It does not score a source, rank its reliability, or guess whether it supports the claim.</li>
            <li>It does not detect that two sources disagree. You mark each one; the flag is the count.</li>
            <li>It does not send anything anywhere. No account, no server, no analytics.</li>
          </ul>
          <p className="prose__note">
            Read the full method note on the{" "}
            <Link href="/method/">method page</Link>.
          </p>
        </div>
        <div className="prose prose--panel">
          <h2>Built for the last hour before publishing</h2>
          <p>
            The failure this catches is ordinary: a draft where three sentences carry numbers nobody can
            trace, and two sources that quietly disagree. A spreadsheet can hold the same data, but it
            will not flag the gaps or tell you what is still open when you hand it over.
          </p>
          <p>
            The report you export says which claims are backed, which are not, and what a reviewer
            decided. It never says a claim is true.
          </p>
        </div>
      </section>

      <Dialog
        open={creating}
        title="Start a review"
        description="Name the document you are checking. You can change any of this later."
        onClose={() => setCreating(false)}
        footer={
          <div className="dialog__actions">
            <span className="dialog__hint">Stored only in this browser.</span>
            <div className="dialog__buttons">
              <button type="button" className="button button--ghost" onClick={() => setCreating(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="button button--primary"
                onClick={() => {
                  const project = makeProject({ title, documentTitle, reviewer }, now());
                  dispatch({ type: "create-project", project });
                  setCreating(false);
                  setTitle("");
                  setDocumentTitle("");
                  setReviewer("");
                  notify("Review created.", "success");
                  router.push(`/workspace/?p=${project.id}`);
                }}
              >
                Create review
              </button>
            </div>
          </div>
        }
      >
        <div className="form">
          <div className="field">
            <label className="field__label" htmlFor="new-title">
              Review name <span className="field__required">required</span>
            </label>
            <input
              id="new-title"
              className="input"
              value={title}
              placeholder="Quarterly review — claim check"
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="new-document">
              Document being checked
            </label>
            <input
              id="new-document"
              className="input"
              value={documentTitle}
              placeholder="Draft v4, dated 12 March"
              onChange={(event) => setDocumentTitle(event.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="new-reviewer">
              Reviewer name
            </label>
            <input
              id="new-reviewer"
              className="input"
              value={reviewer}
              placeholder="Who is signing this off"
              onChange={(event) => setReviewer(event.target.value)}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}
