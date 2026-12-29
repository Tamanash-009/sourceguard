"use client";

import { Dialog } from "./Dialog";

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
  tone = "danger",
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  tone?: "danger" | "neutral";
}) {
  return (
    <Dialog
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <div className="dialog__actions">
          <span className="dialog__hint">This cannot be undone.</span>
          <div className="dialog__buttons">
            <button type="button" className="button button--ghost" onClick={onCancel}>
              Cancel
            </button>
            <button
              type="button"
              className={`button ${tone === "danger" ? "button--danger" : "button--primary"}`}
              onClick={onConfirm}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      }
    >
      <p className="confirm__body">{body}</p>
    </Dialog>
  );
}
