"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { FIRST_LOOP, planetOf } from "@/lib/content/shift-high/voyage";
import type { aboutSkills } from "@/lib/content/shift-high/voyage-about";
import { skillAt, STOP_COPY } from "@/lib/content/shift-high/voyage-skills";
import { finished, isGuided, openLoop, type Voyage } from "@/lib/shift-high/voyage";
import { comeBack, takeOff, type Trip } from "@/lib/shift-high/voyageFlight";
import { type Way, wayOf } from "@/lib/shift-high/voyageMap";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";
import { goalOf, stretchOf } from "@/lib/shift-high/voyageScene";

import { Flight, type Stop } from "./Flight";
import { AfterIt, BeforeIt } from "./Stops";
import { AboutIt, AboutLoop } from "./Story";
import { planKey, useVoyage } from "./VoyageProvider";

const NOTHING = {};
type Plan = { way: Way; trip: Trip; planets: readonly number[]; back: boolean };

/** Taking off while a loop is open, or loop 1 is waiting to start. Else coming back from the one that just closed. */
function flightFor(team: Voyage, fromMap: boolean): Plan | null {
  const guided = isGuided(team);
  const back = !openLoop(team) && !guided;
  const first = guided ? FIRST_LOOP.planets : [];
  const way = wayOf(team, first);
  const trip = back ? comeBack(team, way, fromMap) : takeOff(team, way, first);
  if (!trip) return null;
  return { way, trip, back, planets: back ? finished(team).at(-1)!.planets.slice(-1) : goalOf(team, first) };
}

/** The ship's own page. Taking off it stops at each planet of the loop; coming back it stops once, at the last. Then the home sky, or the next loop's question. Skipping a look back from the map returns to the map. */
export function FlyOn({ about = NOTHING }: { about?: ReturnType<typeof aboutSkills> }) {
  const { mine: team, ready, setDraft, cameFrom } = useVoyage();
  const router = useRouter();
  const [plan, setPlan] = useState<Plan | null>(null);
  const fromMap = cameFrom === VOYAGE_ROUTES.planets;
  const home = useCallback(() => router.replace(VOYAGE_ROUTES.sky), [router]);

  useEffect(() => router.prefetch(VOYAGE_ROUTES.sky), [router]);
  useEffect(() => {
    if (!ready || plan) return;
    const next = flightFor(team, fromMap);
    if (next) setPlan(next);
    else home();
  }, [ready, team, fromMap, plan, home]);

  if (!plan) return null;
  const nextQuestion = () => {
    setDraft(planKey(team), { at: "question" });
    router.replace(VOYAGE_ROUTES.plan);
  };
  const stops: Stop[] = plan.planets.map((n) =>
    plan.back
      ? { name: planetOf(n).name, body: <AfterIt team={team} />, more: { title: `รอบที่ ${finished(team).length}`, body: <AboutLoop team={team} /> }, button: STOP_COPY.next, onGo: nextQuestion }
      : { name: planetOf(n).name, body: <BeforeIt team={team} planet={n} />, more: { title: skillAt(n).name, body: <AboutIt team={team} planet={n} about={about[skillAt(n).id]} /> }, button: STOP_COPY.go },
  );
  return <Flight way={plan.way} trip={plan.trip} stretch={stretchOf(finished(team).length)} stops={stops} onDone={plan.back && fromMap ? router.back : home} />;
}
