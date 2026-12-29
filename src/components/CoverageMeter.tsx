export function CoverageMeter({
  value,
  backed,
  total,
  caption,
}: {
  value: number;
  backed: number;
  total: number;
  caption?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="meter">
      <div className="meter__head">
        <span className="meter__label">Backed by attached evidence</span>
        <span className="meter__value">
          {backed}
          <span className="meter__of">/{total}</span>
        </span>
      </div>
      <div
        className="meter__track"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        aria-valuetext={`${clamped}% of claims have a source with evidence attached`}
        aria-label="Claims backed by attached evidence"
      >
        <span className="meter__fill" style={{ width: `${clamped}%` }} />
      </div>
      <p className="meter__caption">{caption ?? `${clamped}% of claims have a source with evidence attached`}</p>
    </div>
  );
}
