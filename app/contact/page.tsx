import type { Metadata } from "next";

import { SiteChrome } from "@/components/site/SiteChrome";
import { INSTAGRAM_URL } from "@/lib/content/site";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";

const SUPPORT_EMAIL = "support@passionseed.org";

export const metadata: Metadata = {
  title: "ติดต่อเรา",
  description: `LINE ${SHIFT_PAYMENT.lineId}, ${SUPPORT_EMAIL}`,
  alternates: { canonical: "/contact" },
};

/**
 * The one way to reach us. It links to channels a person reads. The old
 * /contact and /support forms said "sent" without sending anything, so there
 * is no form here until one really delivers.
 */
export default function ContactPage() {
  return (
    <SiteChrome src="contact">
      <main className="site-wrap flex min-h-[70svh] flex-col justify-center py-16">
        <h1 className="site-display">ติดต่อเรา</h1>
        <div className="mt-8">
          <a href={SHIFT_PAYMENT.lineUrl} target="_blank" rel="noopener noreferrer" className="site-button">
            ทัก LINE {SHIFT_PAYMENT.lineId}
          </a>
        </div>
        <p className="mt-6 flex flex-wrap gap-x-8">
          <a href={`mailto:${SUPPORT_EMAIL}`} className="site-link">
            {SUPPORT_EMAIL}
          </a>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="site-link">
            Instagram
          </a>
        </p>
      </main>
    </SiteChrome>
  );
}
