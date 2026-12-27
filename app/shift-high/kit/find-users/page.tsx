import type { Metadata } from "next";

import { KIT_FIND_USERS } from "@/components/request-for-winners/toolkit/content";
import { KitFindUsers } from "@/components/request-for-winners/toolkit/KitFindUsers";
import { ToolkitShell } from "@/components/request-for-winners/toolkit/ToolkitShell";
import { SiteChrome } from "@/components/site/SiteChrome";

const TITLE = `${KIT_FIND_USERS.title} | Shift[High]`;

/** Kit 1, free (Big, 2026-12-18: "free check and kit 1"). */
export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: KIT_FIND_USERS.lead,
  alternates: { canonical: "/shift-high/kit/find-users" },
  openGraph: { type: "website", siteName: "PassionSeed", locale: "th_TH", title: TITLE, description: KIT_FIND_USERS.lead, url: "/shift-high/kit/find-users" },
};

export default function Page() {
  return (
    <SiteChrome src="shift-high">
      <ToolkitShell>
        <KitFindUsers />
      </ToolkitShell>
    </SiteChrome>
  );
}
