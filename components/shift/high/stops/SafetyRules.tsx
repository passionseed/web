import { SAFETY_GROUPS, SAFETY_TOP } from "@/lib/content/shift-high/safety";

import s from "./safety.module.css";

/** The four safety rules to remember, with the rest folded right under them. `extra` is what one stop adds. */
export function SafetyRules({ extra = [] }: { extra?: readonly string[] }) {
  const groups = extra.length > 0 ? [...SAFETY_GROUPS, { label: "เฉพาะสถานีนี้", lines: extra }] : SAFETY_GROUPS;
  return (
    <div className={s.rules}>
      <ol className={s.top}>
        {SAFETY_TOP.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <details>
        <summary>ดูข้ออื่นๆ</summary>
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
      </details>
    </div>
  );
}
