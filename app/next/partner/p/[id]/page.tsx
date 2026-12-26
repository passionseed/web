import { Suspense } from "react";
import { OwnerProblem } from "@/components/next/partner/OwnerProblem";

export default async function PartnerProblemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <OwnerProblem problemId={id} />
    </Suspense>
  );
}
