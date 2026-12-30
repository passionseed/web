import { TeamRoom } from "@/components/next/maker/TeamRoom";

export default async function TeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TeamRoom teamId={id} />;
}
