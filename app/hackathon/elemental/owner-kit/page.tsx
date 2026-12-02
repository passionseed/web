import type { Metadata } from "next";

import { OwnerKit, type OwnerKitProgressData } from "@/components/hackathon/elemental/owner-kit/OwnerKit";
import { countClips } from "@/components/hackathon/elemental/owner-kit/owner-progress";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { loadOwnerConfirm, loadOwnerUploads } from "@/lib/hackathon/elemental/owner-confirm-store";
import { parseOwnerElement, verifyOwnerLink } from "@/lib/hackathon/elemental/owner-link";
import { loadOwnerMentorView } from "@/lib/hackathon/elemental/owner-mentor-store";
import { loadOwnerPrefill } from "@/lib/hackathon/elemental/owner-prefill-store";
import { ownerUploadsAllowed } from "@/lib/hackathon/elemental/owner-register-store";
import { latestSlotFiles } from "@/lib/hackathon/elemental/owner-upload";

/**
 * The Elemental problem-owner kit. Anyone can read the guide; the upload form
 * opens only on a signed link made with `pnpm elemental:owner-kit link`.
 * Not indexed: it's shared by link with problem owners.
 */
export const metadata: Metadata = {
  title: `${ELEMENTAL.edition} Hackathon: ชุดเจ้าของโจทย์`,
  description: "สิ่งที่เราขอจากเจ้าของโจทย์ วิธีถ่าย และที่อัปโหลดไฟล์",
  robots: { index: false, follow: false },
};

export default async function OwnerKitPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const element = parseOwnerElement(one(params.el));
  const org = one(params.o);
  const signature = one(params.s);
  const upload = org && signature && verifyOwnerLink(org, element, signature) ? { org, signature } : null;
  // A link that tried to be signed but doesn't check out: say so, rather than quietly showing the public guide.
  const linkBroken = Boolean(org || signature) && !upload;
  // Only a signed link sees (and can change) the org's confirmation, and what's done and left.
  if (!upload) return <OwnerKit element={element} upload={null} linkBroken={linkBroken} />;
  const [confirmed, prefill, uploads, mentor, uploadsOpen] = await Promise.all([
    loadOwnerConfirm(upload.org),
    // What staff already know, to start the confirm form with. The page opens without it.
    loadOwnerPrefill(upload.org).catch((error) => {
      console.error("Couldn't load the owner prefill", error);
      return null;
    }),
    loadOwnerUploads(upload.org),
    loadOwnerMentorView(upload.org),
    // If the bucket can't say, show the uploader: the upload route checks again and refuses.
    ownerUploadsAllowed(upload.org).catch(() => true),
  ]);
  const slotFiles = latestSlotFiles(uploads);
  const progress: OwnerKitProgressData = {
    clips: countClips(uploads.map((f) => f.key)),
    slots: { portrait: slotFiles.portrait?.url, logo: slotFiles.logo?.url },
    uploadsOpen,
    mentor: {
      cells: mentor.cells,
      waiting: mentor.bookings.filter((b) => b.status === "pending").length,
      awaitingApproval: mentor.mentorId !== null && !mentor.approved,
    },
  };
  // A saved confirmation always wins: the prefill only starts a form nobody has saved yet.
  return <OwnerKit element={element} upload={upload} confirmed={confirmed} prefill={confirmed ? null : prefill} progress={progress} />;
}
