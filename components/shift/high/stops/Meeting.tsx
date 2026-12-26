import { SAFETY_FIRST, type Stop, STOPS_COPY, VISIT_WAYS } from "@/lib/content/shift-high/stops";

import s from "./safety.module.css";

/** The words to ask with, how to take no for an answer, and who goes first at a school. */
export function Asking({ stop, say = stop.say }: { stop: Stop; /** The words of the way the team picked. */ say?: string }) {
  return (
    <>
      <p>“{say}”</p>
      <p>“{STOPS_COPY.say.free}”</p>
      <p>{STOPS_COPY.say.silence}</p>
      {SAFETY_FIRST.includes(stop.n) && <p>{STOPS_COPY.say.school}</p>}
    </>
  );
}

/** The ways to watch someone's real work. All of them count the same, so no team is stuck by where it lives. */
export function Ways() {
  return (
    <ol className={s.ways}>
      {VISIT_WAYS.map((way) => (
        <li key={way}>{way}</li>
      ))}
    </ol>
  );
}
