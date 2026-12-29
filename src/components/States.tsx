import type { ReactNode } from "react";

export function LoadingState({ label = "Opening your local reviews" }: { label?: string }) {
  return (
    <div className="loading" role="status" aria-live="polite" aria-busy="true">
      <span className="loading__spinner" aria-hidden="true" />
      <span className="loading__label">{label}</span>
      <div className="skeleton-grid" aria-hidden="true">
        <div className="skeleton skeleton--tall" />
        <div className="skeleton" />
        <div className="skeleton skeleton--short" />
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  body,
  actions,
  icon = "ledger",
}: {
  title: string;
  body: ReactNode;
  actions?: ReactNode;
  icon?: "ledger" | "search" | "file";
}) {
  return (
    <div className="empty">
      <div className="empty__mark" aria-hidden="true">
        {icon === "search" ? (
          <svg viewBox="0 0 48 48" width="40" height="40">
            <circle cx="21" cy="21" r="12" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M30 30l9 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        ) : icon === "file" ? (
          <svg viewBox="0 0 48 48" width="40" height="40">
            <path d="M13 7h14l8 8v26H13z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            <path d="M27 7v8h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            <path d="M18 25h12M18 31h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 48 48" width="40" height="40">
            <rect x="9" y="8" width="30" height="32" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M15 17h18M15 23h18M15 29h11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        )}
      </div>
      <h2 className="empty__title">{title}</h2>
      <div className="empty__body">{body}</div>
      {actions ? <div className="empty__actions">{actions}</div> : null}
    </div>
  );
}

export function ErrorState({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="errorstate" role="alert">
      <div className="errorstate__mark" aria-hidden="true">
        <svg viewBox="0 0 40 40" width="32" height="32">
          <path d="M20 6l15 27H5z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M20 16v8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="20" cy="28" r="1.4" fill="currentColor" />
        </svg>
      </div>
      <div>
        <h2 className="errorstate__title">{title}</h2>
        <p className="errorstate__message">{message}</p>
        {action ? <div className="errorstate__action">{action}</div> : null}
      </div>
    </div>
  );
}
