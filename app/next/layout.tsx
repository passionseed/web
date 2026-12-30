import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { Shell } from "@/components/next/ui/Shell";
import { iannnnnCow } from "@/components/home/notesFont";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";
import { WorldProvider } from "@/lib/next/world/store";
import "@/components/next/next.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "ย่านตัวอย่าง",
  description: "ที่ที่คนรุ่นใหม่ทำของจริงให้คนจริงใช้ (โลกตัวอย่าง ทุกคนในนี้แต่งขึ้น)",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#141210" };

/** The platform preview. Made-up people only; it exists in dev and on PR previews, never on the live site. */
export default function NextLayout({ children }: { children: ReactNode }) {
  if (!demoPagesAllowed()) notFound();
  return (
    <WorldProvider>
      <div className={`nx ${iannnnnCow.variable}`}>
        <Shell>{children}</Shell>
      </div>
    </WorldProvider>
  );
}
