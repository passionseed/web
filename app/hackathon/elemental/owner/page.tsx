import type { Metadata } from "next";
import { cookies } from "next/headers";

import { OwnerDashboard } from "@/components/hackathon/elemental/owner-kit/OwnerDashboard";
import { OwnerFrame } from "@/components/hackathon/elemental/owner-kit/OwnerFrame";
import { OwnerLogin } from "@/components/hackathon/elemental/owner-kit/OwnerLogin";
import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { loadOwnerConfirm, loadOwnerUploads } from "@/lib/hackathon/elemental/owner-confirm-store";
import { signOwnerLink } from "@/lib/hackathon/elemental/owner-link";
import { OWNER_SESSION_COOKIE, readOwnerToken } from "@/lib/hackathon/elemental/owner-session";

export const metadata: Metadata = {
  title: `${ELEMENTAL.edition} Hackathon: หน้าเจ้าของโจทย์`,
  description: "เข้าสู่ระบบด้วยอีเมล ดูและเปลี่ยนสิ่งที่เลือกไว้ และส่งไฟล์",
  robots: { index: false, follow: false },
};

/**
 * The problem owner's dashboard. Logged out: ask for the email they gave on
 * the confirmation form and email them a login link. Logged in (cookie set by
 * ./login): their status, uploads and choices.
 */
export default async function OwnerPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const owner = readOwnerToken("session", (await cookies()).get(OWNER_SESSION_COOKIE)?.value);

  if (!owner) {
    return (
      <OwnerFrame tag="เจ้าของโจทย์">
        <h1 className="mt-12 text-[44px] leading-[1.15] sm:text-[64px]" style={{ fontWeight: 200 }}>
          หน้าเจ้าของโจทย์
        </h1>
        <p className="mt-3 max-w-[560px] text-[19px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
          ดูและเปลี่ยนสิ่งที่เลือกไว้ ส่งไฟล์ และดูว่ามีอะไรต่อ ใส่อีเมลแล้วเราจะส่งลิงก์เข้าระบบให้ ไม่ต้องใช้รหัสผ่าน
        </p>
        <OwnerLogin expired={params.expired === "1"} />
      </OwnerFrame>
    );
  }

  const [confirmed, uploads] = await Promise.all([loadOwnerConfirm(owner.org), loadOwnerUploads(owner.org)]);
  return (
    <OwnerDashboard
      org={owner.org}
      element={owner.element}
      signature={signOwnerLink(owner.org, owner.element)}
      confirmed={confirmed}
      uploads={uploads}
    />
  );
}
