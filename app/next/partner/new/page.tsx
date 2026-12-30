import { Suspense } from "react";
import { PutUpProblem } from "@/components/next/partner/PutUpProblem";

export default function NewProblemPage() {
  return (
    <Suspense>
      <PutUpProblem />
    </Suspense>
  );
}
