import { ShiftRows, ShiftSection } from "@/components/shift/ShiftSub";
import { SCHOOL_ARC } from "@/lib/content/shift-school";

/** The 7 days, one row per stage. */
export function SchoolArc() {
  return (
    <ShiftSection id="arc" title={SCHOOL_ARC.heading}>
      <ShiftRows
        rows={SCHOOL_ARC.steps.map((step) => ({
          label: step.day,
          title: step.title,
          body: step.body,
          small: step.with,
        }))}
      />
    </ShiftSection>
  );
}
