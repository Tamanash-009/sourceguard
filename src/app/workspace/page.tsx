import { Suspense } from "react";
import { WorkspaceView } from "@/components/WorkspaceView";
import { LoadingState } from "@/components/States";

export const metadata = { title: "Review — SourceGuard" };

export default function WorkspacePage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <WorkspaceView />
    </Suspense>
  );
}
