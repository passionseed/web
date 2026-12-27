"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { finished } from "@/lib/shift-high/voyage";
import { hopOf, type Trip } from "@/lib/shift-high/voyageFlight";
import { type Way, wayOf } from "@/lib/shift-high/voyageMap";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";
import { stretchOf } from "@/lib/shift-high/voyageScene";

import { Flight } from "./Flight";
import { isStill } from "./still";
import { useVoyage } from "./VoyageProvider";

/** The ship moves on: to a loop's first planet when it begins, on to its last when it ends. Then the home sky, over that world. */
export function FlyOn() {
  const { mine: team, ready } = useVoyage();
  const router = useRouter();
  const [flight, setFlight] = useState<{ way: Way; trip: Trip } | null>(null);
  const home = useCallback(() => router.replace(VOYAGE_ROUTES.sky), [router]);

  useEffect(() => {
    if (!ready) return;
    const way = wayOf(team, []);
    const trip = hopOf(team, way);
    if (trip && !isStill()) setFlight({ way, trip });
    else home();
  }, [ready, team, home]);

  return flight && <Flight way={flight.way} trip={flight.trip} stretch={stretchOf(finished(team).length)} onDone={home} />;
}
