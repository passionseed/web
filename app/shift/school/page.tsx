import type { Metadata } from "next";

import { MetaPixel } from "@/components/shift/MetaPixel";
import { SchoolArc } from "@/components/shift/school/SchoolArc";
import {
  SCHOOL_CONTACT_ID,
  SchoolContact,
} from "@/components/shift/school/SchoolContact";
import { SchoolDmFab } from "@/components/shift/school/SchoolDmFab";
import { SchoolFaq } from "@/components/shift/school/SchoolFaq";
import { SchoolHero } from "@/components/shift/school/SchoolHero";
import { SchoolLearning } from "@/components/shift/school/SchoolLearning";
import { SchoolPartnership } from "@/components/shift/school/SchoolPartnership";
import { SchoolPosters } from "@/components/shift/school/SchoolPosters";
import { SchoolPromise } from "@/components/shift/school/SchoolPromise";
import { SchoolData } from "@/components/shift/school/SchoolData";
import { SchoolVoices } from "@/components/shift/school/SchoolVoices";
import { SchoolWho } from "@/components/shift/school/SchoolWho";
import sub from "@/components/shift/shiftSub.module.css";
import { SiteChrome } from "@/components/site/SiteChrome";
import { SCHOOL_META } from "@/lib/content/shift-school";

export const metadata: Metadata = {
  title: SCHOOL_META.title,
  description: SCHOOL_META.description,
  alternates: { canonical: "/shift/school" },
  openGraph: {
    title: SCHOOL_META.ogTitle,
    description: SCHOOL_META.ogDescription,
    url: "https://www.passionseed.org/shift/school",
    type: "website",
  },
};

/**
 * /shift/school: the proposal a teacher reads to open a SHIFT cohort for
 * their students, and the link they forward to parents. It follows the
 * reader's questions: what students do, how they learn, what we promise, how
 * we use the data and what the family consents to, what the school does,
 * proof, who we are, FAQ, posters to save, then the one door (an Instagram DM).
 * Copy lives in lib/content/shift-school.ts.
 */
export default function ShiftSchoolPage() {
  return (
    <SiteChrome src="shift-school" stars underNav>
      <div className={sub.page} lang="th">
        <MetaPixel pagePath="/shift/school" />
        <main className="site-wrap">
          <SchoolHero />
          <SchoolArc />
          <SchoolLearning />
          <SchoolPromise />
          <SchoolData />
          <SchoolPartnership />
          <SchoolVoices />
          <SchoolWho />
          <SchoolFaq />
          <SchoolPosters />
          <SchoolContact />
        </main>
        <SchoolDmFab contactId={SCHOOL_CONTACT_ID} />
      </div>
    </SiteChrome>
  );
}
