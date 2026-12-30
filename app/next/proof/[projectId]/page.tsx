import { ProjectView } from "@/components/next/proof/ProjectView";

export default async function ProofPage({ params }: { params: Promise<{ projectId: string }> }) {
  return <ProjectView projectId={(await params).projectId} />;
}
