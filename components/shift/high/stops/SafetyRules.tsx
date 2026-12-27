import { DoorOpen, MessageCircle, ShieldCheck, Users } from "lucide-react";

import { SAFETY_GLANCE, SAFETY_GROUPS, SAFETY_TOP } from "@/lib/content/shift-high/safety";

import s from "./safety.module.css";

/** One picture a rule, in the order of SAFETY_GLANCE. */
const ICONS = [ShieldCheck, Users, DoorOpen, MessageCircle];

type Rules = { glance: readonly string[]; top: readonly string[]; more?: { label: string; lines: readonly string[] } };
const USUAL: Rules = { glance: SAFETY_GLANCE, top: SAFETY_TOP };

/** The four rules at a glance, always in view, with every rule in full one tap away. `extra` is what one stop adds; `rules` replaces the four. */
export function SafetyRules({ extra = [], rules = USUAL }: { extra?: readonly string[]; rules?: Rules }) {
  const groups = [{ label: "จำ 4 ข้อนี้", lines: rules.top }, ...(rules.more ? [rules.more] : []), ...SAFETY_GROUPS, ...(extra.length > 0 ? [{ label: "เฉพาะสถานีนี้", lines: extra }] : [])];
  return (
    <section className={s.rules} aria-label="ก่อนไปเจอใคร">
      <ul className={s.glance}>
        {rules.glance.map((rule, i) => {
          const Icon = ICONS[i];
          return (
            <li key={rule}>
              <Icon aria-hidden="true" />
              {rule}
            </li>
          );
        })}
      </ul>
      <details>
        <summary>อ่านก่อนไปเจอใคร</summary>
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
    </section>
  );
}
