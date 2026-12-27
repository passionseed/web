import { Fold } from "@/components/shift/high/loop/Fold";
import s from "@/components/shift/high/loop/loop.module.css";
import { SAFETY_GROUPS, VOYAGE_SAFETY } from "@/lib/content/shift-high/safety";

const GROUPS = [{ label: "จำ 4 ข้อนี้", lines: VOYAGE_SAFETY.top }, VOYAGE_SAFETY.more, ...SAFETY_GROUPS];

/** Every safety rule in one closed row, with the two that matter most in view. */
export function BeforeYouGo() {
  return (
    <Fold label={VOYAGE_SAFETY.title} hint={VOYAGE_SAFETY.hint}>
      {GROUPS.map(({ label, lines }) => (
        <section key={label}>
          <p className={s.under}>{label}</p>
          <ul className={s.list}>
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ))}
    </Fold>
  );
}
