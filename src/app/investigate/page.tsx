import { Suspense } from "react";
import { InvestigateRun } from "@/components/InvestigateRun";
export const metadata = { title: "Investigating · OAuth Launch Guide" };
export default function Page() {
  return (
    <Suspense>
      <InvestigateRun />
    </Suspense>
  );
}
