import { ShiftSection } from "@/components/shift/ShiftSub";
import sub from "@/components/shift/shiftSub.module.css";
import { SCHOOL_WHO } from "@/lib/content/shift-school";

import styles from "./shiftSchool.module.css";

/** Who is behind SHIFT, why, and the track record: parents and teachers ask this before they ask about price. */
export function SchoolWho() {
  return (
    <ShiftSection id="who" title={SCHOOL_WHO.heading}>
      <p className="max-w-2xl text-lg font-semibold leading-relaxed">{SCHOOL_WHO.body}</p>
      <p className={`${styles.body} mt-2`}>{SCHOOL_WHO.why}</p>
      <dl className={`${sub.versus} mt-8`}>
        {SCHOOL_WHO.proof.map((item) => (
          <div key={item.stat}>
            <dt className={styles.stat}>{item.stat}</dt>
            <dd className={styles.body}>{item.label}</dd>
          </div>
        ))}
      </dl>
    </ShiftSection>
  );
}
