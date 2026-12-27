import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ElementSelect } from "@/components/hackathon/elemental/element-select/ElementSelect";
import { trirong } from "@/components/hackathon/elemental/fonts";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";
import { demoElementSelect, type ElementSelectQuery } from "@/lib/hackathon/elemental/element-select";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "เลือกธาตุ (เดโม)", robots: { index: false, follow: false } };

/**
 * The element-select page with made-up data; nothing saves. Dev and previews
 * only. ?element=fire|water|earth|air|aether|none &by=team|staff
 * &locked=deadline|handedIn &island=0 &name=
 */
export default async function ElementSelectDemoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!demoPagesAllowed()) notFound();
  const raw = await searchParams;
  const q: ElementSelectQuery = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  return (
    <div className={trirong.variable}>
      <ElementSelect data={demoElementSelect(q)} demo />
    </div>
  );
}
