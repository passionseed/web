import type { ReactNode } from "react";
import { CalendarPlus } from "lucide-react";

import { INK } from "@/components/shift/poster/riso";
import { tint } from "@/components/shift/theme/tokens";
import type { RisoIconName } from "@/components/shift/poster/RisoIcons";
import {
  googleCalendarUrl,
  longThaiDate,
  sessionDetails,
  sessionSteps,
  timeRangeLabel,
  type AlumniDefaults,
  type AlumniSession,
  type SessionStep,
} from "@/lib/content/shift-alumni";

import styles from "./alumni.module.css";

import { DEFAULT_TOPIC, TIME_TBD } from "./AlumniSessionCard";

/**
 * The next session agenda below the RSVP panel. Poster exports continue to
 * use the shared icon names and inks; the web agenda wears the site look.
 */


/** Icons for the steps, in order; cycles for longer runs. */
export const STEP_ICONS: RisoIconName[] = ["sparkle", "mic", "people", "hammer", "rocket"];
export const STEP_INKS = [INK.yellow, INK.orange, INK.pink, INK.paper, INK.yellow];

function Steps({ steps }: { steps: SessionStep[] }) {
  return (
    <ol className={styles.steps}>
      {steps.map((step, i) => (
        <li key={`${step.label}-${step.text}`}>
          <span aria-hidden="true">{i + 1}</span>
          <p>
            {step.label && <small>{step.label}</small>}
            {step.text}
          </p>
        </li>
      ))}
    </ol>
  );
}

export function NextSessionFeature({
  session,
  defaults,
  rsvp,
}: {
  session: AlumniSession;
  defaults: AlumniDefaults;
  /** Optional extra under the details. RSVP lives at the top of the page. */
  rsvp?: ReactNode;
}) {
  const { startTime, endTime, place } = sessionDetails(session, defaults);
  const steps = sessionSteps(session.topic);
  const calendarUrl = googleCalendarUrl(session, defaults);
  const first = session.date === defaults.firstDate;

  return (
    <section
      aria-labelledby="next-session"
      className={styles.session}
    >
      <h2 id="next-session" className="text-xl font-semibold">
        มีอะไรบ้าง
      </h2>
      <p className="mt-1 leading-relaxed" style={{ color: tint("cc") }}>
        {longThaiDate(session.date)}
        {first ? " · ครั้งแรก" : ""} ·{" "}
        {timeRangeLabel(startTime, endTime) ?? TIME_TBD}
        {place && <span style={{ color: tint("80") }}> · {place}</span>}
      </p>

      {steps.length > 1 ? (
        <Steps steps={steps} />
      ) : (
        <p className="mt-3 text-lg font-semibold">{steps[0]?.text || DEFAULT_TOPIC}</p>
      )}

      {session.note && (
        <p className="mt-5 leading-relaxed" style={{ color: tint("b3") }}>
          {session.note}
        </p>
      )}
      {session.host && (
        <p className="mt-3 text-sm" style={{ color: tint("99") }}>
          co-host: {session.host}
        </p>
      )}

      {rsvp}

      {calendarUrl && (
        <a
          href={calendarUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="site-link mt-3"
        >
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          เพิ่มลง Google Calendar
        </a>
      )}
    </section>
  );
}
