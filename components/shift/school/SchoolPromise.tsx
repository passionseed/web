import { ShiftSection } from "@/components/shift/ShiftSub";
import { SCHOOL_PROMISE } from "@/lib/content/shift-school";

import styles from "./shiftSchool.module.css";

/** The one measurable promise, with the free extension if a student falls short. */
export function SchoolPromise() {
  return (
    <ShiftSection id="promise" title={SCHOOL_PROMISE.heading}>
      <div className={styles.promise}>
        <p className={styles.numeral}>
          <strong>{SCHOOL_PROMISE.numeral}</strong> {SCHOOL_PROMISE.numeralCaption}
        </p>
        <div>
          <p className={styles.body}>{SCHOOL_PROMISE.body}</p>
          <p className="mt-3 font-semibold leading-relaxed">{SCHOOL_PROMISE.guarantee}</p>
        </div>
      </div>
    </ShiftSection>
  );
}
