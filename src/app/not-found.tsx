import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page">
      <div className="empty">
        <div className="empty__mark" aria-hidden="true">
          <svg viewBox="0 0 48 48" width="40" height="40">
            <circle cx="21" cy="21" r="12" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M30 30l9 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
        <h1 className="empty__title">That page does not exist</h1>
        <p className="empty__body">
          SourceGuard has three screens: your reviews, a review, and its evidence report.
        </p>
        <div className="empty__actions">
          <Link className="button button--primary" href="/">
            Back to reviews
          </Link>
        </div>
      </div>
    </div>
  );
}
