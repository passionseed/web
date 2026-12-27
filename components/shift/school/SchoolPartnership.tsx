import { ShiftSection } from "@/components/shift/ShiftSub";
import sub from "@/components/shift/shiftSub.module.css";
import { SCHOOL_PARTNERSHIP } from "@/lib/content/shift-school";

import { SchoolList } from "./SchoolList";
import styles from "./shiftSchool.module.css";

/** What the school gets, the two things it does, what it never has to do, and safeguarding. */
export function SchoolPartnership() {
  const { gets, does, doesNot, safeguarding, never } = SCHOOL_PARTNERSHIP;
  return (
    <ShiftSection id="school" title={SCHOOL_PARTNERSHIP.heading}>
      <div className={sub.versus}>
        <SchoolList title={gets.title} items={gets.items} />
        <SchoolList title={does.title} items={does.items} />
        <div>
          <h3>{doesNot.title}</h3>
          <p className={styles.body}>{doesNot.body}</p>
        </div>
        <SchoolList title={safeguarding.title} items={safeguarding.items} />
      </div>
      <p className={`${styles.body} mt-8`}>{never}</p>
    </ShiftSection>
  );
}
