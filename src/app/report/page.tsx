import { Suspense } from "react";
import { ReportView } from "@/components/ReportView";
import { LoadingState } from "@/components/States";

export const metadata = { title: "Evidence report — SourceGuard" };

export default function ReportPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <ReportView />
    </Suspense>
  );
}
