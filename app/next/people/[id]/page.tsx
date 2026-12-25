import { RecordView } from "@/components/next/proof/RecordView";

export default async function RecordPage({ params }: { params: Promise<{ id: string }> }) {
  return <RecordView personId={(await params).id} />;
}
