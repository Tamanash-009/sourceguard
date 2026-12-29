export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role="img"
      aria-label="SourceGuard"
      className="logo"
    >
      <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#12141a" stroke="#3a3f4b" strokeWidth="1" />
      <path d="M10 8.5h12" stroke="#e8c27a" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M10 13h8" stroke="#8f96a3" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M10 17.5h6" stroke="#8f96a3" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M11 22.5l3 3 7-7" stroke="#f7f3ea" strokeWidth="1.9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark">
      <Logo />
      <span className="wordmark__text">
        Source<span className="wordmark__accent">Guard</span>
      </span>
    </span>
  );
}
