import { ShiftRows, ShiftSection } from "@/components/shift/ShiftSub";
import { SCHOOL_LEARNING } from "@/lib/content/shift-school";

/** The one rule, then AI collaboration, AI mentor, near-peer mentors and community. */
export function SchoolLearning() {
  return (
    <ShiftSection id="learning" title={SCHOOL_LEARNING.heading}>
      <ShiftRows two rows={[SCHOOL_LEARNING.principle, ...SCHOOL_LEARNING.modes]} />
    </ShiftSection>
  );
}
