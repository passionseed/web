import { A4View } from "@/components/next/proof/A4View";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ project?: string | string[] }>;
}

export default async function A4Page({ params, searchParams }: Props) {
  const { project } = await searchParams;
  return <A4View personId={(await params).id} projectId={typeof project === "string" ? project : undefined} />;
}
