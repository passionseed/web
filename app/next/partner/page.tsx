import { Suspense } from "react";
import { OwnerProblem } from "@/components/next/partner/OwnerProblem";

export default function PartnerPage() {
  return (
    <Suspense>
      <OwnerProblem />
    </Suspense>
  );
}
