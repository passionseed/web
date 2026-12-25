import { ProblemDetail } from "@/components/next/problems/ProblemDetail";

export default async function ProblemPage({ params }: { params: Promise<{ id: string }> }) {
  return <ProblemDetail problemId={(await params).id} />;
}
