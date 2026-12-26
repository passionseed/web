import type { Stop } from "@/lib/content/shift-high/stops";

import s from "./steps.module.css";

/** A stop in three short lines. The full checks stay behind a tap. */
export function StopSteps({ stop }: { stop: Stop }) {
  return (
    <ol className={s.steps}>
      {stop.steps.map((step) => (
        <li key={step}>{step}</li>
      ))}
    </ol>
  );
}
