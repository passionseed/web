import { FoundationCheck } from "@/components/shift/high/loop/FoundationCheck";
import { BLOCK_IDS } from "@/lib/content/shift-high/blocks";

export default async function Page({ searchParams }: { searchParams: Promise<{ block?: string }> }) {
  const { block } = await searchParams;
  return <FoundationCheck open={BLOCK_IDS.find((id) => id === block) ?? null} />;
}
