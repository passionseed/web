import type { Metadata } from "next";

import { RFW } from "@/components/request-for-winners/facts";
import { RfwWelcomePage } from "@/components/request-for-winners/RfwWelcomePage";
import { SiteChrome } from "@/components/site/SiteChrome";

export const metadata: Metadata = {
  title: `ยินดีต้อนรับสู่ ${RFW.name} | PassionSeed`,
  // Sent to paid members only.
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <SiteChrome src="request-for-winners">
      <RfwWelcomePage />
    </SiteChrome>
  );
}
