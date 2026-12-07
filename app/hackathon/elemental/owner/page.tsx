import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";

import { DUE } from "@/components/hackathon/elemental/owner-kit/OwnerKit";
import { OwnerEmailNotice, type OwnerEmailStatus } from "@/components/hackathon/elemental/owner-kit/OwnerEmailNotice";
import { OwnerEntry } from "@/components/hackathon/elemental/owner-kit/OwnerEntry";
import { OwnerFrame } from "@/components/hackathon/elemental/owner-kit/OwnerFrame";
import { OwnerHome } from "@/components/hackathon/elemental/owner-kit/OwnerHome";
import { OwnerTeams } from "@/components/hackathon/elemental/owner-kit/OwnerTeams";
import { ELEMENT_MARKS } from "@/components/hackathon/elemental/owner-kit/scenes";
import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";
import { elementalCommunityLinks } from "@/lib/hackathon/elemental/community-links";
import { loadOwnerConfirm, loadOwnerUploads } from "@/lib/hackathon/elemental/owner-confirm-store";
import { signOwnerLink } from "@/lib/hackathon/elemental/owner-link";
import { feedOpensAt } from "@/lib/hackathon/elemental/owner-feed";
import { loadOwnerMentorId, loadOwnerMentorView } from "@/lib/hackathon/elemental/owner-mentor-store";
import { loadOwnerOrgMeta, ownerUploadsAllowed } from "@/lib/hackathon/elemental/owner-register-store";
import { OWNER_SESSION_COOKIE, readOwnerToken } from "@/lib/hackathon/elemental/owner-session";
import { loadOwnerFeed } from "@/lib/supabase/elemental-owner-feed";

export const metadata: Metadata = {
  title: `${ELEMENTAL.edition} Hackathon: หน้าเจ้าของโจทย์`,
  description: "ลงทะเบียนเป็นเจ้าของโจทย์หรือ Mentor เลือกเวลา Q&A ส่งคลิป และดูสิ่งที่เลือกไว้",
  robots: { index: false, follow: false },
};

/**
 * The one link for every problem owner and mentor (Big, 2026-11-30).
 * Logged out: log in by email, or register. Logged in (cookie set by ./login
 * or ./register): a short checklist home.
 */
export default async function OwnerPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const owner = readOwnerToken("session", (await cookies()).get(OWNER_SESSION_COOKIE)?.value);
  // Set by ./verify-email, the link that confirms a new login email.
  const emailStatus: OwnerEmailStatus | null = params.email === "changed" || params.email === "failed" ? params.email : null;

  if (!owner) {
    return (
      <OwnerFrame tag="เจ้าของโจทย์">
        <h1 className="mt-12 text-[40px] leading-[1.15] sm:text-[60px]" style={{ fontWeight: 200 }}>
          หน้าเจ้าของโจทย์
        </h1>
        <p className="mt-3 max-w-[560px] text-[18px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
          สำหรับองค์กรเจ้าของโจทย์และ Mentor ของ <span style={{ fontStyle: "italic" }}>{ELEMENTAL.edition}</span> Hackathon
          เลือกเวลา Q&A ส่งคลิป และเปลี่ยนสิ่งที่เลือกไว้ได้ที่นี่ ไม่ต้องใช้รหัสผ่าน
        </p>
        {params.failed === "1" && (
          <p className="mt-6 max-w-[560px] px-4 py-3 text-[17px]" style={{ border: `1px solid ${EL.flame}`, color: EL.cream, fontWeight: 300 }} role="alert">
            ลงทะเบียนไม่สำเร็จ ลองกดลิงก์ในอีเมลอีกครั้ง หรือทักทีมงาน
          </p>
        )}
        {emailStatus && <OwnerEmailNotice status={emailStatus} />}
        <OwnerEntry expired={params.expired === "1"} startWith={params.new === "1" ? "register" : "login"} due={formatThaiDate(DUE)} />
      </OwnerFrame>
    );
  }

  const now = new Date();
  const element = owner.element;
  const [confirmed, uploads, mentor, meta, uploadsOpen, feed] = await Promise.all([
    loadOwnerConfirm(owner.org),
    loadOwnerUploads(owner.org),
    loadOwnerMentorView(owner.org),
    loadOwnerOrgMeta(owner.org).catch(() => null),
    // If the bucket can't say, show the uploader: the upload route checks again and refuses.
    ownerUploadsAllowed(owner.org).catch(() => true),
    // "Your teams": only for an owner with an element. Bookings need the mentor id.
    element
      ? loadOwnerMentorId(owner.org)
          .catch(() => null)
          .then((mentorId) => loadOwnerFeed(element, mentorId, now))
      : Promise.resolve(null),
  ]);
  const opensAt = feedOpensAt();
  const teams = element
    ? {
        first: now.getTime() >= opensAt.getTime(),
        node: (
          <>
            {confirmed?.roles.judge && (
              <p className="mt-10 text-[18px]" style={{ fontWeight: 300 }}>
                <Link href="/hackathon/elemental/owner/scores" className="underline underline-offset-4" style={{ color: EL.cream }}>
                  ให้คะแนนผลงาน →
                </Link>
              </p>
            )}
            <OwnerTeams element={element} feed={feed} now={now} opensAt={opensAt} accent={ELEMENT_MARKS[element].color} />
          </>
        ),
      }
    : null;
  return (
    <OwnerHome
      org={owner.org}
      element={owner.element}
      signature={signOwnerLink(owner.org, owner.element)}
      confirmed={confirmed}
      uploads={uploads}
      mentor={mentor}
      selfRegistered={meta !== null}
      uploadsOpen={uploadsOpen}
      mentorOnly={meta?.mentorOnly ?? false}
      orgName={meta?.name ?? null}
      discordUrl={elementalCommunityLinks().discord}
      welcome={params.welcome === "1"}
      teams={teams}
      emailStatus={emailStatus}
    />
  );
}
