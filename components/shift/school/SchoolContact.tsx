import { ArrowRight } from "lucide-react";

import { ShiftSection } from "@/components/shift/ShiftSub";
import sub from "@/components/shift/shiftSub.module.css";
import { SCHOOL_CONTACT, SCHOOL_CONTACT_LINKS } from "@/lib/content/shift-school";

import styles from "./shiftSchool.module.css";

export const SCHOOL_CONTACT_ID = "start";

/**
 * Closing call to action. Same door as /pathlab/partner: an Instagram DM
 * thread that lands in the existing DM lead funnel, with the SHIFT LINE OA
 * beside it for parents who would rather ask there.
 */
export function SchoolContact() {
  return (
    <ShiftSection id={SCHOOL_CONTACT_ID} title={SCHOOL_CONTACT.heading}>
      <p className={styles.body}>{SCHOOL_CONTACT.body}</p>
      <ol className={styles.steps}>
        {SCHOOL_CONTACT.steps.map((step, index) => (
          <li key={step}>
            <span aria-hidden="true">{index + 1}</span>
            {step}
          </li>
        ))}
      </ol>
      <div className={sub.actions}>
        <a
          href={SCHOOL_CONTACT_LINKS.igDm}
          target="_blank"
          rel="noopener noreferrer"
          className="site-button w-full sm:w-auto"
        >
          <span>{SCHOOL_CONTACT.primaryCta}</span>
          <ArrowRight size={18} aria-hidden="true" />
        </a>
        <a href={SCHOOL_CONTACT_LINKS.line} target="_blank" rel="noopener noreferrer" className="site-link">
          {SCHOOL_CONTACT.secondaryCta}
        </a>
      </div>
      <p className={`${sub.quiet} mt-3 leading-relaxed`}>{SCHOOL_CONTACT.parentLine}</p>
    </ShiftSection>
  );
}
