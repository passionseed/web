import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { OrientationNotFound, OrientationPage, OrientationSignedOut } from "@/components/hackathon/elemental/orientation/OrientationView";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Orientation form demo", robots: { index: false, follow: false } };

/**
 * The orientation form with made-up data; nothing saves. Dev and previews only.
 * ?state=signedout | notfound | saved
 */
export default async function OrientationDemoPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  if (!demoPagesAllowed()) notFound();
  const { state } = await searchParams;
  let body;
  if (state === "signedout") body = <OrientationSignedOut demo />;
  else if (state === "notfound") body = <OrientationNotFound demo />;
  else if (state === "saved")
    body = (
      <OrientationPage
        demo
        saved
        initial={{
          teamName: "ทีมน้ำใส",
          fullName: "ใจดี ตัวอย่าง",
          experience: 3,
          onsite: "yes",
          province: "เชียงใหม่",
          grade: "m5",
          faculty: "วิศวกรรมศาสตร์",
          workshopWish: null,
          teamFormed: "self",
          discordJoined: "yes",
          lineOpenchatJoined: "no",
        }}
      />
    );
  else body = <OrientationPage demo saved={false} initial={{ teamName: "ทีมน้ำใส", fullName: "ใจดี ตัวอย่าง", grade: "m4" }} />;
  return <div className={trirong.variable}>{body}</div>;
}
