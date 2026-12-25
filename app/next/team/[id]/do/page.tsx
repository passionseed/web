import { DoScreen } from "@/components/next/maker/DoScreen";

export default async function TeamStepPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DoScreen teamId={id} />;
}
