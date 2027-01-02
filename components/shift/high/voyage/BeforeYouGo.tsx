import { Fold } from "@/components/shift/high/loop/Fold";
import s from "@/components/shift/high/loop/loop.module.css";
import { VOYAGE_SAFETY } from "@/lib/content/shift-high/safety";
import type { Circle } from "@/lib/content/shift-high/voyage";

/** Every safety rule in one closed row, with the two that matter most in view. A post has its own two. */
export function BeforeYouGo({ circle }: { circle?: Circle }) {
  const { title, hint } = circle === "post" ? VOYAGE_SAFETY.post : VOYAGE_SAFETY.meet;
  return (
    <Fold label={title} hint={hint}>
      {VOYAGE_SAFETY.groups.map(({ label, lines }) => (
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
