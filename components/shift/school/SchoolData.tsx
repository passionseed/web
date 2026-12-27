import { ShiftRows, ShiftSection } from "@/components/shift/ShiftSub";
import sub from "@/components/shift/shiftSub.module.css";
import { SCHOOL_CONTACT_LINKS, SCHOOL_DATA } from "@/lib/content/shift-school";

import { SchoolList } from "./SchoolList";
import styles from "./shiftSchool.module.css";

/**
 * Data and consent, written for the parent. Every SHIFT round is product
 * R&D, so this is consent to use learning data to improve the program, not
 * enrolment in an academic study: why we collect, the one required consent
 * and the two optional ones, what we collect, and what we promise.
 */
export function SchoolData() {
  return (
    <ShiftSection id="data" title={SCHOOL_DATA.heading}>
      <h3 className="text-lg font-semibold">{SCHOOL_DATA.why.title}</h3>
      <p className={`${styles.body} mt-1`}>{SCHOOL_DATA.why.body}</p>
      <p className="mb-6 mt-4 max-w-2xl font-semibold leading-relaxed">{SCHOOL_DATA.joinLine}</p>

      <ShiftRows
        rows={SCHOOL_DATA.layers.map((layer) => ({
          label: layer.tag,
          title: layer.title,
          body: layer.body,
          small: layer.options?.join(" · "),
        }))}
      />

      <div className={`${sub.versus} mt-8`}>
        <SchoolList title={SCHOOL_DATA.collect.title} items={SCHOOL_DATA.collect.items} />
        <SchoolList title={SCHOOL_DATA.promises.title} items={SCHOOL_DATA.promises.items} />
      </div>
      <p className="mt-4 leading-relaxed">
        {SCHOOL_DATA.contactLabel}{" "}
        <a href={`mailto:${SCHOOL_CONTACT_LINKS.dataEmail}`} className="site-link">
          {SCHOOL_CONTACT_LINKS.dataEmail}
        </a>
      </p>
    </ShiftSection>
  );
}
