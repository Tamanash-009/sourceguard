"use client";

import { useRef, useState } from "react";
import { Dialog } from "./Dialog";
import { useApp } from "@/state/AppProvider";
import { makeSource } from "@/domain/project";
import { SOURCE_KINDS, SOURCE_KIND_LABEL, type Project, type Source, type SourceKind } from "@/domain/types";
import { fileToAttachment, formatBytes } from "@/lib/attachment";

export function SourceDialog({
  open,
  project,
  source,
  onClose,
}: {
  open: boolean;
  project: Project;
  source: Source | null;
  onClose: () => void;
}) {
  const { dispatch, notify, now } = useApp();
  const [title, setTitle] = useState(source?.title ?? "");
  const [url, setUrl] = useState(source?.url ?? "");
  const [publisher, setPublisher] = useState(source?.publisher ?? "");
  const [kind, setKind] = useState<SourceKind>(source?.kind ?? "primary");
  const [publishedOn, setPublishedOn] = useState(source?.publishedOn ?? "");
  const [accessedOn, setAccessedOn] = useState(source?.accessedOn ?? now().slice(0, 10));
  const [note, setNote] = useState(source?.note ?? "");
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localAttachments, setLocalAttachments] = useState(source?.attachments ?? []);
  const titleRef = useRef<HTMLInputElement>(null);

  const titleInvalid = title.trim().length === 0;
  const urlInvalid = url.trim() !== "" && !/^https?:\/\/\S+$/i.test(url.trim());

  async function onAttach(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const attachment = await fileToAttachment(file, now());
      if (source) {
        dispatch({ type: "attach-file", projectId: project.id, sourceId: source.id, attachment });
        setLocalAttachments((current) => [...current, attachment]);
      } else {
        setLocalAttachments((current) => [...current, attachment]);
      }
      notify(`Attached ${file.name}.`, "success");
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Could not read that file.", "error");
    } finally {
      setBusy(false);
    }
  }

  function save() {
    if (titleInvalid || urlInvalid) {
      setShowErrors(true);
      titleRef.current?.focus();
      return;
    }
    const payload = makeSource(
      {
        id: source?.id,
        title,
        url,
        publisher,
        publishedOn,
        accessedOn,
        kind,
        note,
        attachments: localAttachments,
      },
      now(),
    );
    if (source) {
      dispatch({ type: "update-source", projectId: project.id, source: payload });
      notify("Source updated.", "success");
    } else {
      dispatch({ type: "add-source", projectId: project.id, source: payload });
      notify("Source added to the library.", "success");
    }
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={source ? "Edit source" : "Add a source"}
      description="Record where the claim is supposed to come from. SourceGuard will not open the link or check it."
      footer={
        <div className="dialog__actions">
          <span className="dialog__hint">A URL is stored as text. Nothing is fetched.</span>
          <div className="dialog__buttons">
            <button type="button" className="button button--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="button button--primary" onClick={save}>
              {source ? "Save source" : "Add source"}
            </button>
          </div>
        </div>
      }
    >
      <div className="form">
        <div className="field">
          <label className="field__label" htmlFor="source-title">
            Title <span className="field__required">required</span>
          </label>
          <input
            id="source-title"
            ref={titleRef}
            className={`input${showErrors && titleInvalid ? " input--invalid" : ""}`}
            value={title}
            aria-invalid={showErrors && titleInvalid}
            aria-describedby={showErrors && titleInvalid ? "source-title-error" : undefined}
            placeholder="Close-out report, section 3"
            onChange={(event) => setTitle(event.target.value)}
          />
          {showErrors && titleInvalid ? (
            <p className="field__error" id="source-title-error" role="alert">
              A source needs a title so the report can name it.
            </p>
          ) : null}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="source-url">
            URL, if it has one
          </label>
          <input
            id="source-url"
            className={`input input--mono${showErrors && urlInvalid ? " input--invalid" : ""}`}
            value={url}
            aria-invalid={showErrors && urlInvalid}
            aria-describedby={showErrors && urlInvalid ? "source-url-error" : "source-url-help"}
            placeholder="https://example.org/report"
            onChange={(event) => setUrl(event.target.value)}
          />
          {showErrors && urlInvalid ? (
            <p className="field__error" id="source-url-error" role="alert">
              A URL has to start with http:// or https://, or be left empty.
            </p>
          ) : (
            <p className="field__help" id="source-url-help">
              Left empty for a paper copy, an internal document or an interview.
            </p>
          )}
        </div>

        <div className="field-row">
          <div className="field">
            <label className="field__label" htmlFor="source-publisher">
              Publisher or owner
            </label>
            <input
              id="source-publisher"
              className="input"
              value={publisher}
              onChange={(event) => setPublisher(event.target.value)}
            />
          </div>
          <div className="field field--shrink">
            <label className="field__label" htmlFor="source-kind">
              Kind of source
            </label>
            <select
              id="source-kind"
              className="input"
              value={kind}
              onChange={(event) => setKind(event.target.value as SourceKind)}
            >
              {SOURCE_KINDS.map((option) => (
                <option key={option} value={option}>
                  {SOURCE_KIND_LABEL[option]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label className="field__label" htmlFor="source-published">
              Published
            </label>
            <input
              id="source-published"
              type="date"
              className="input"
              value={publishedOn}
              onChange={(event) => setPublishedOn(event.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="source-accessed">
              Last checked by you
            </label>
            <input
              id="source-accessed"
              type="date"
              className="input"
              value={accessedOn}
              onChange={(event) => setAccessedOn(event.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="source-note">
            Note
          </label>
          <textarea
            id="source-note"
            className="input input--area"
            rows={2}
            value={note}
            placeholder="Which part of it matters, what is odd about it"
            onChange={(event) => setNote(event.target.value)}
          />
        </div>

        <div className="attach">
          <div className="attach__row">
            <input
              id="source-attach"
              className="attach__input"
              type="file"
              accept="image/*,.pdf,.txt,.csv"
              onChange={(event) => void onAttach(event.target.files?.[0])}
            />
            <label className="button button--ghost button--small" htmlFor="source-attach">
              {busy ? "Reading file…" : "Attach a screenshot or file"}
            </label>
            <span className="attach__note">Kept in this browser. Hashed when attached.</span>
          </div>
          {localAttachments.length > 0 ? (
            <ul className="attachments">
              {localAttachments.map((attachment) => (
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
                    <p className="attachments__name">{attachment.fileName}</p>
                    <p className="attachments__meta">
                      {formatBytes(attachment.byteSize)} · sha256{" "}
                      {attachment.sha256 ? `${attachment.sha256.slice(0, 16)}…` : "not recorded"}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="button button--quiet button--small"
                    onClick={() => {
                      if (source) {
                        dispatch({
                          type: "remove-attachment",
                          projectId: project.id,
                          sourceId: source.id,
                          attachmentId: attachment.id,
                        });
                      }
                      setLocalAttachments((current) =>
                        current.filter((item) => item.id !== attachment.id),
                      );
                    }}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </Dialog>
  );
}
