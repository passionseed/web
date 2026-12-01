import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ParentView } from "@/components/hackathon/elemental/research/ParentView";
import { parentLinkExpiry, thaiShortDate } from "@/lib/hackathon/elemental/research";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Parent sign-off demo", robots: { index: false, follow: false } };

/** The parent's page with made-up data; nothing is saved. Local dev and Vercel previews only. ?state=agreed shows it after agreeing. */
export default async function ParentDemoPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  if (!demoPagesAllowed()) notFound();
  const { state } = await searchParams;
  return (
    <ParentView
      token="demo"
      who="มิว"
      fullName="ตัวอย่าง ทดสอบ"
      state={state === "agreed" ? "agreed" : "waiting"}
      research={state === "agreed" ? true : null}
      linkUntil={thaiShortDate(parentLinkExpiry().toISOString())}
      demo
    />
  );
}
