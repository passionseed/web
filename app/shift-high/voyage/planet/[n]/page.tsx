import { notFound } from "next/navigation";

import { PlanetPage } from "@/components/shift/high/voyage/PlanetPage";
import { PLANETS } from "@/lib/content/shift-high/voyage";

export default async function Page({ params }: { params: Promise<{ n: string }> }) {
  const n = Number((await params).n);
  if (!PLANETS.some((planet) => planet.n === n)) notFound();
  return <PlanetPage n={n} />;
}
