import { ToolPage } from "@/components/next/tools/ToolPage";

export default async function NextToolPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return <ToolPage projectId={projectId} />;
}
