"use client";

import type { ClaimAnalysis } from "@/domain/analysis";
import type { Claim } from "@/domain/types";
import { FlagChip, StatusPill } from "./Pills";

export function ClaimCard({
  claim,
  index,
  analysis,
  onOpen,
}: {
  claim: Claim;
  index: number;
  analysis: ClaimAnalysis;
  onOpen: () => void;
}) {
  const flags = analysis.flags;

  return (
    <li className={`claim${flags.length > 0 ? " claim--flagged" : ""}`}>
      <div className="claim__rail" aria-hidden="true" />
      <div className="claim__body">
        <div className="claim__top">
          <span className="claim__index">Claim {index}</span>
          {claim.section ? <span className="claim__section">{claim.section}</span> : null}
          <StatusPill status={claim.status} />
        </div>
        <p className="claim__text">{claim.text}</p>
        <div className="claim__flags">
          {flags.length === 0 ? (
            <span className="claim__clean">Source and evidence recorded</span>
          ) : (
            flags.map((flag) => <FlagChip key={flag} flag={flag} showExplain />)
          )}
        </div>
        <div className="claim__foot">
          <p className="claim__counts">
            {analysis.sourceCount === 0 ? (
              "No source linked"
            ) : (
              <>
                <span className="count count--supports">{analysis.supports} supporting</span>
                <span aria-hidden="true"> · </span>
                <span className="count count--contradicts">{analysis.contradicts} contradicting</span>
                <span aria-hidden="true"> · </span>
                <span className="count count--unclear">{analysis.unclear} unclear</span>
              </>
            )}
          </p>
          <button type="button" className="button button--ghost button--small" onClick={onOpen}>
            Review claim
            <span className="sr-only">: {claim.text.slice(0, 60)}</span>
          </button>
        </div>
      </div>
    </li>
  );
}
