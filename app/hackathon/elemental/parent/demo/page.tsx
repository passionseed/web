import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ParentView } from "@/components/hackathon/elemental/research/ParentView";
import { parentLinkExpiry, thaiShortDate } from "@/lib/hackathon/elemental/research";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Parent sign-off demo", robots: { index: false, follow: false } };

/**
 * The parent's page with made-up data; nothing is saved. Local dev and Vercel
 * previews only. ?state=agreed shows it after agreeing (research not
 * answered), &research=yes|no with an answer; ?state=declined after
 * declining; ?name=none with no parent name from the sign-up, so the name
 * field shows. The email: /hackathon/elemental/parent/demo/email.
 */
export default async function ParentDemoPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string; research?: string; name?: string }>;
}) {
  if (!demoPagesAllowed()) notFound();
  const { state, research, name } = await searchParams;
  const shown = state === "agreed" || state === "declined" ? state : "waiting";
  return (
    <ParentView
      who="มิว"
      fullName="ตัวอย่าง ทดสอบ"
      signerName={name === "none" ? null : "ผู้ปกครอง ทดสอบ"}
      state={shown}
      research={shown === "agreed" && research === "yes" ? true : shown === "agreed" && research === "no" ? false : null}
      linkUntil={thaiShortDate(parentLinkExpiry().toISOString())}
      demo
    />
  );
}
