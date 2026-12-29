"use client";

import { useApp } from "@/state/AppProvider";

export function Toast() {
  const { notice, dismissNotice } = useApp();
  return (
    <div className="toast-region" role="status" aria-live="polite" aria-atomic="true">
      {notice ? (
        <div className={`toast toast--${notice.tone}`}>
          <span className="toast__text">{notice.message}</span>
          <button type="button" className="toast__close" onClick={dismissNotice} aria-label="Dismiss message">
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      ) : null}
    </div>
  );
}
