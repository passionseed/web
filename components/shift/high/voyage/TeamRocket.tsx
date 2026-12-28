import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { rocketColors } from "@/lib/shift-high/rocket";

import v from "./sky.module.css";

/** The team's own rocket, as wide as its box and in its middle. Without the first screen's own placement: with it, an iPhone that came through the map drew the rocket half its height beside its trail (Big, 28 Dec: "trail not at booster"). */
export function TeamRocket({ idPrefix }: { idPrefix: string }) {
  return <Rocket className={v.rocket} design={rocketColors(1234567)} idPrefix={idPrefix} />;
}
