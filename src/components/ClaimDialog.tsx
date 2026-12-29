"use client";

import { useMemo, useRef, useState } from "react";
import { Dialog } from "./Dialog";
import { RelationTag, StatusPill } from "./Pills";
import { useApp } from "@/state/AppProvider";
import { makeClaim, makeLink } from "@/domain/project";
import {
  RELATIONS,
  REVIEW_STATUSES,
  REVIEW_STATUS_LABEL,
  SOURCE_KIND_LABEL,
  type Claim,
  type Project,
  type Relation,
  type ReviewStatus,
} from "@/domain/types";
import { fileToAttachment, formatBytes } from "@/lib/attachment";

interface DraftLink {
  key: string;
  linkId: string | null;
  sourceId: string;
  relation: Relation;
  quote: string;
  locator: string;
}

function draftFrom(claim: Claim | null): DraftLink[] {
  if (!claim) return [];
  return claim.links.map((link, index) => ({
    key: link.id || `existing-${index}`,
    linkId: link.id,
    sourceId: link.sourceId,
    relation: link.relation,
    quote: link.quote,
    locator: link.locator,
  }));
}

export function ClaimDialog({
  open,
  project,
  claim,
  onClose,
}: {
  open: boolean;
  project: Project;
  claim: Claim | null;
  onClose: () => void;
}) {
  const { dispatch, notify, now } = useApp();
  const [text, setText] = useState(claim?.text ?? "");
  const [section, setSection] = useState(claim?.section ?? "");
  const [status, setStatus] = useState<ReviewStatus>(claim?.status ?? "unreviewed");
  const [resolution, setResolution] = useState(claim?.resolution ?? "");
  const [reviewerNote, setReviewerNote] = useState(claim?.reviewerNote ?? "");
  const [links, setLinks] = useState<DraftLink[]>(() => draftFrom(claim));
  const [pickerSource, setPickerSource] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});
  const textRef = useRef<HTMLTextAreaElement>(null);

  const sourceById = useMemo(
    () => new Map(project.sources.map((source) => [source.id, source])),
    [project.sources],
  );

  const counts = useMemo(() => {
    let supports = 0;
    let contradicts = 0;
    let unclear = 0;
    for (const link of links) {
      if (link.relation === "supports") supports += 1;
      else if (link.relation === "contradicts") contradicts += 1;
      else unclear += 1;
    }
    return { supports, contradicts, unclear };
  }, [links]);

  const conflict = counts.supports > 0 && counts.contradicts > 0;
  const textInvalid = text.trim().length < 8;
  const availableSources = project.sources.filter(
    (source) => !links.some((link) => link.sourceId === source.id),
  );

  function updateLink(key: string, patch: Partial<DraftLink>) {
    setLinks((current) => current.map((link) => (link.key === key ? { ...link, ...patch } : link)));
  }

  function addLink() {
    if (!pickerSource) return;
    setLinks((current) => [
      ...current,
      {
        key: `new-${Date.now()}-${current.length}`,
        linkId: null,
        sourceId: pickerSource,
        relation: "supports",
        quote: "",
        locator: "",
      },
    ]);
    setPickerSource("");
  }

  async function onAttach(sourceId: string, file: File | undefined) {
    if (!file) return;
    setUploading(sourceId);
    try {
      const attachment = await fileToAttachment(file, now());
      dispatch({ type: "attach-file", projectId: project.id, sourceId, attachment });
      notify(`Attached ${file.name} to the source.`, "success");
    } catch (cause) {
      notify(
        cause instanceof Error ? `Could not read that file: ${cause.message}` : "Could not read that file.",
        "error",
      );
    } finally {
      setUploading(null);
      const input = fileInputs.current[sourceId];
      if (input) input.value = "";
    }
  }

  function save() {
    if (textInvalid) {
      setShowErrors(true);
      textRef.current?.focus();
      return;
    }
    const trimmedText = text.trim();
    const trimmedSection = section.trim();

    if (!claim) {
      const created = makeClaim({ text: trimmedText, section: trimmedSection }, now());
      created.status = status;
      created.resolution = resolution.trim();
      created.reviewerNote = reviewerNote.trim();
      created.links = links.map((link) =>
        makeLink(
          { sourceId: link.sourceId, relation: link.relation, quote: link.quote, locator: link.locator },
          now(),
        ),
      );
      created.reviewedAt = status === "unreviewed" ? null : now();
      dispatch({ type: "add-claim", projectId: project.id, claim: created });
      notify("Claim added.", "success");
      onClose();
      return;
    }

    dispatch({
      type: "update-claim",
      projectId: project.id,
      claimId: claim.id,
      patch: {
        text: trimmedText,
        section: trimmedSection,
        resolution: resolution.trim(),
        reviewerNote: reviewerNote.trim(),
      },
    });
    if (status !== claim.status) {
      dispatch({ type: "set-status", projectId: project.id, claimId: claim.id, status });
    }

    const draftIds = new Set(links.map((link) => link.linkId).filter((id): id is string => Boolean(id)));
    for (const existing of claim.links) {
      if (!draftIds.has(existing.id)) {
        dispatch({ type: "remove-link", projectId: project.id, claimId: claim.id, linkId: existing.id });
      }
    }
    for (const link of links) {
      if (!link.linkId) {
        const created = makeLink(
          { sourceId: link.sourceId, relation: link.relation, quote: link.quote, locator: link.locator },
          now(),
        );
        dispatch({ type: "add-link", projectId: project.id, claimId: claim.id, link: created });
        continue;
      }
      const before = claim.links.find((item) => item.id === link.linkId);
      const changed =
        !before ||
        before.relation !== link.relation ||
        before.quote !== link.quote ||
        before.locator !== link.locator ||
        before.sourceId !== link.sourceId;
      if (changed) {
        dispatch({
          type: "update-link",
          projectId: project.id,
          claimId: claim.id,
          linkId: link.linkId,
          patch: { relation: link.relation, quote: link.quote, locator: link.locator },
        });
      }
    }
    notify("Claim saved.", "success");
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="wide"
      title={claim ? "Review claim" : "Add a claim"}
      description={
        claim
          ? "Record what this claim says, which sources are meant to back it, and the evidence you attached."
          : "Type the claim exactly as it appears in the document, then link the sources you have."
      }
      footer={
        <div className="dialog__actions">
          <span className="dialog__hint">Nothing is checked automatically. Your entries are the record.</span>
          <div className="dialog__buttons">
            <button type="button" className="button button--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="button button--primary" onClick={save}>
              {claim ? "Save claim" : "Add claim"}
            </button>
          </div>
        </div>
      }
    >
      <div className="form">
        <div className="field">
          <label className="field__label" htmlFor="claim-text">
            Claim <span className="field__required">required</span>
          </label>
          <textarea
            id="claim-text"
            ref={textRef}
            className={`input input--area${showErrors && textInvalid ? " input--invalid" : ""}`}
            value={text}
            rows={3}
            aria-invalid={showErrors && textInvalid}
            aria-describedby={showErrors && textInvalid ? "claim-text-error" : "claim-text-help"}
            onChange={(event) => setText(event.target.value)}
          />
          {showErrors && textInvalid ? (
            <p className="field__error" id="claim-text-error" role="alert">
              Enter the claim as it appears in the document (at least a few words).
            </p>
          ) : (
            <p className="field__help" id="claim-text-help">
              Copy the sentence, not a summary of it. SourceGuard never extracts claims for you.
            </p>
          )}
        </div>

        <div className="field-row">
          <div className="field">
            <label className="field__label" htmlFor="claim-section">
              Section
            </label>
            <input
              id="claim-section"
              className="input"
              value={section}
              placeholder="Results, Costs, Scope…"
              onChange={(event) => setSection(event.target.value)}
            />
          </div>
          <div className="field field--shrink">
            <span className="field__label" id="claim-status-label">
              Review status
            </span>
            <div className="segmented" role="radiogroup" aria-labelledby="claim-status-label">
              {REVIEW_STATUSES.map((option) => (
                <label key={option} className={`segmented__option${status === option ? " is-selected" : ""}`}>
                  <input
                    type="radio"
                    name="claim-status"
                    value={option}
                    checked={status === option}
                    onChange={() => setStatus(option)}
                  />
                  <span>{REVIEW_STATUS_LABEL[option]}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <section className="dialog__section" aria-labelledby="claim-sources-heading">
          <div className="dialog__section-head">
            <h3 id="claim-sources-heading" className="dialog__section-title">
              Sources and evidence
            </h3>
            <span className="count-badge">
              {links.length} {links.length === 1 ? "source" : "sources"}
            </span>
          </div>

          {links.length === 0 ? (
            <p className="dialog__section-empty">
              No source linked yet. A claim with no source is flagged in the checklist and in the report.
            </p>
          ) : null}

          <ul className="linklist">
            {links.map((link) => {
              const source = sourceById.get(link.sourceId);
              const attached = source?.attachments ?? [];
              const hasEvidence =
                link.quote.trim() !== "" || link.locator.trim() !== "" || attached.length > 0;
              return (
                <li key={link.key} className="linklist__item">
                  <div className="linklist__head">
                    <div>
                      <p className="linklist__title">{source?.title ?? "Source no longer in the library"}</p>
                      <p className="linklist__meta">
                        {source ? SOURCE_KIND_LABEL[source.kind] : "Missing source"}
                        {source?.publisher ? ` · ${source.publisher}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="button button--quiet"
                      onClick={() =>
                        setLinks((current) => current.filter((item) => item.key !== link.key))
                      }
                    >
                      Unlink
                    </button>
                  </div>

                  <div
                    className="relation-picker"
                    role="radiogroup"
                    aria-label={`Relationship for ${source?.title ?? "source"}`}
                  >
                    {RELATIONS.map((relation) => (
                      <label
                        key={relation}
                        className={`relation-picker__option relation-picker__option--${relation}${link.relation === relation ? " is-selected" : ""}`}
                      >
                        <input
                          type="radio"
                          name={`relation-${link.key}`}
                          value={relation}
                          checked={link.relation === relation}
                          onChange={() => updateLink(link.key, { relation })}
                        />
                        <span>
                          {relation === "supports"
                            ? "Supports"
                            : relation === "contradicts"
                              ? "Contradicts"
                              : "Unclear"}
                        </span>
                      </label>
                    ))}
                  </div>

                  <div className="field-row">
                    <div className="field">
                      <label className="field__label" htmlFor={`quote-${link.key}`}>
                        Quote from the source
                      </label>
                      <textarea
                        id={`quote-${link.key}`}
                        className="input input--area input--mono"
                        rows={2}
                        value={link.quote}
                        placeholder="Paste the passage you are relying on"
                        onChange={(event) => updateLink(link.key, { quote: event.target.value })}
                      />
                    </div>
                    <div className="field field--shrink">
                      <label className="field__label" htmlFor={`locator-${link.key}`}>
                        Where in the source
                      </label>
                      <input
                        id={`locator-${link.key}`}
                        className="input"
                        value={link.locator}
                        placeholder="Page 4, table 2"
                        onChange={(event) => updateLink(link.key, { locator: event.target.value })}
                      />
                    </div>
                  </div>

                  <div className="attach">
                    <div className="attach__row">
                      <input
                        ref={(element) => {
                          fileInputs.current[link.sourceId] = element;
                        }}
                        id={`attach-${link.key}`}
                        className="attach__input"
                        type="file"
                        accept="image/*,.pdf,.txt,.csv"
                        onChange={(event) => void onAttach(link.sourceId, event.target.files?.[0])}
                      />
                      <label className="button button--ghost button--small" htmlFor={`attach-${link.key}`}>
                        {uploading === link.sourceId ? "Reading file…" : "Attach a screenshot or file"}
                      </label>
                      <span className="attach__note">Stored in this browser only, hashed on attach.</span>
                    </div>
                    {attached.length > 0 ? (
                      <ul className="attachments">
                        {attached.map((attachment) => (
                          <li key={attachment.id} className="attachments__item">
                            {attachment.preview ? (
                              <img
                                className="attachments__thumb"
                                src={attachment.preview}
                                alt={`Preview of ${attachment.fileName}`}
                              />
                            ) : (
                              <span className="attachments__file" aria-hidden="true">
                                FILE
                              </span>
                            )}
                            <div className="attachments__body">
                              <p className="attachments__name">
                                {attachment.fileName}
                                {attachment.synthetic ? (
                                  <span className="tag tag--sample">Sample</span>
                                ) : null}
                              </p>
                              <p className="attachments__meta">
                                {formatBytes(attachment.byteSize)} · sha256{" "}
                                {attachment.sha256
                                  ? `${attachment.sha256.slice(0, 16)}…`
                                  : "not recorded"}
                              </p>
                            </div>
                            <button
                              type="button"
                              className="button button--quiet button--small"
                              onClick={() =>
                                dispatch({
                                  type: "remove-attachment",
                                  projectId: project.id,
                                  sourceId: link.sourceId,
                                  attachmentId: attachment.id,
                                })
                              }
                            >
                              Remove
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>

                  {!hasEvidence ? (
                    <p className="inline-hint inline-hint--warning">
                      No quote, locator or file is attached for this source. The claim stays flagged until
                      something is.
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>

          <div className="linkpicker">
            <label className="field__label" htmlFor="link-source-select">
              Link a source
            </label>
            <div className="linkpicker__row">
              <select
                id="link-source-select"
                className="input"
                value={pickerSource}
                onChange={(event) => setPickerSource(event.target.value)}
              >
                <option value="">Choose a source from the library…</option>
                {availableSources.map((source) => (
                  <option key={source.id} value={source.id}>
                    {source.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="button button--ghost"
                onClick={addLink}
                disabled={!pickerSource}
              >
                Link source
              </button>
            </div>
            {project.sources.length === 0 ? (
              <p className="field__help">
                The source library is empty. Close this dialog and add a source first.
              </p>
            ) : null}
          </div>
        </section>

        <div className="field-row">
          <div className="field">
            <label className="field__label" htmlFor="claim-resolution">
              Reviewer decision
            </label>
            <textarea
              id="claim-resolution"
              className="input input--area"
              rows={3}
              value={resolution}
              placeholder="Keep, rewrite, cut, or what has to happen before this runs"
              onChange={(event) => setResolution(event.target.value)}
            />
            <p className="field__help">
              Written by you. The report shows this as a decision, never as a finding.
            </p>
          </div>
          <div className="field field--shrink">
            <label className="field__label" htmlFor="claim-note">
              Reviewer note
            </label>
            <textarea
              id="claim-note"
              className="input input--area"
              rows={3}
              value={reviewerNote}
              placeholder="What you noticed while checking"
              onChange={(event) => setReviewerNote(event.target.value)}
            />
          </div>
        </div>

        {conflict ? (
          <p className="inline-hint inline-hint--critical" role="status">
            These sources conflict: {counts.supports} marked supporting, {counts.contradicts} contradicting.
            Record a decision above so the report says what happens next.
          </p>
        ) : null}

        <div className="claim-preview">
          <span className="claim-preview__label">Live state of this claim</span>
          <StatusPill status={status} />
          {links.map((link) => (
            <span key={link.key} className="claim-preview__item">
              <RelationTag relation={link.relation} />
              <span className="claim-preview__source">
                {sourceById.get(link.sourceId)?.title ?? "Missing source"}
              </span>
            </span>
          ))}
        </div>
      </div>
    </Dialog>
  );
}
