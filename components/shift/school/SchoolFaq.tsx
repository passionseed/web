import { ShiftSection } from "@/components/shift/ShiftSub";
import { SiteAnswers } from "@/components/site/SiteAnswers";
import { SCHOOL_FAQ } from "@/lib/content/shift-school";

export function SchoolFaq() {
  return (
    <ShiftSection id="faq" title={SCHOOL_FAQ.heading}>
      <SiteAnswers rows={SCHOOL_FAQ.items} />
    </ShiftSection>
  );
}
