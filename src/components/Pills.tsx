import { FLAG_META, type FlagId } from "@/domain/analysis";
import {
  RELATION_LABEL,
  REVIEW_STATUS_LABEL,
  type Relation,
  type ReviewStatus,
} from "@/domain/types";

export function StatusPill({ status }: { status: ReviewStatus }) {
  return <span className={`pill pill--status pill--${status}`}>{REVIEW_STATUS_LABEL[status]}</span>;
}

export function FlagChip({ flag, showExplain = false }: { flag: FlagId; showExplain?: boolean }) {
  const meta = FLAG_META[flag];
  return (
    <span className={`flag flag--${meta.tone}`} title={showExplain ? meta.explain : undefined}>
      <span className="flag__dot" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function RelationTag({ relation }: { relation: Relation }) {
  return <span className={`relation relation--${relation}`}>{RELATION_LABEL[relation]}</span>;
}
