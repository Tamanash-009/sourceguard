import { Suspense } from "react";
import { DashboardView } from "@/components/DashboardView";
import { LoadingState } from "@/components/States";

export default function HomePage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <DashboardView />
    </Suspense>
  );
}
