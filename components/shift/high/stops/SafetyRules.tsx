import { SAFETY_GROUPS, SAFETY_TOP } from "@/lib/content/shift-high/safety";

import s from "./safety.module.css";

/** The safety rules, the three that matter most first. `extra` is what one stop adds. */
export function SafetyRules({ extra = [] }: { extra?: readonly string[] }) {
  const groups = extra.length > 0 ? [...SAFETY_GROUPS, { label: "เฉพาะสถานีนี้", lines: extra }] : SAFETY_GROUPS;
  return (
    <div className={s.rules}>
      <ol className={s.top}>
        {SAFETY_TOP.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      {groups.map(({ label, lines }) => (
        <section key={label}>
          <h4>{label}</h4>
          <ul>
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
