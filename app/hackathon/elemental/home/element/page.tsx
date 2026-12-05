import type { Metadata } from "next";
import Link from "next/link";

import { ElementSelect } from "@/components/hackathon/elemental/element-select/ElementSelect";
import { trirong } from "@/components/hackathon/elemental/fonts";
import { HomeNotFound, HomeSignedOut } from "@/components/hackathon/elemental/home/HomeGate";
import { teamStyleFonts } from "@/components/hackathon/elemental/team-style/fonts";
import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { loadElementSelect } from "@/lib/hackathon/elemental/element-select-data";
import { loadSeatElsewhere } from "@/lib/hackathon/elemental/home-data";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `เลือกธาตุของทีม ${ELEMENTAL.edition} Hackathon`,
  robots: { index: false, follow: false },
};

/**
 * The team's element (Big, 2026-12-04): the five elements and their
 * problems, and any member picks or changes the team's element until hand-in.
 * Signed in, found like the home; signed out or no paid sign-up, the home's
 * own gates.
 */
export default async function ElementSelectPage() {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  const fonts = `${trirong.variable} ${teamStyleFonts}`;
  if (!user || user.is_anonymous) {
    return (
      <div className={fonts}>
        <HomeSignedOut />
      </div>
    );
  }
  const load = await loadElementSelect(user);
  if (load.kind === "not_found") {
    return (
      <div className={fonts}>
        <HomeNotFound elsewhere={await loadSeatElsewhere(user)} next="/hackathon/elemental/home/element" />
      </div>
    );
  }
  if (load.kind === "no_team") {
    // DRAFT copy [TH-REVIEW]: the element belongs to a team, so a solo sign-up joins or starts one first.
    return (
      <main className={`${fonts} flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-[#0c0d0c] px-6 text-center text-[#f3efe6]`}>
        <p className="text-3xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
          ธาตุเป็นของทีม
        </p>
        <p className="max-w-sm text-base text-[#e6e1d7]" style={{ fontFamily: EL_FONT.body }}>
          เข้าทีมหรือตั้งทีมก่อน แล้วค่อยมาเลือกธาตุด้วยกัน
        </p>
        <Link href="/hackathon/elemental/home" className="text-sm underline underline-offset-4" style={{ fontFamily: EL_FONT.body }}>
          กลับหน้าหลัก
        </Link>
      </main>
    );
  }
  return (
    <div className={fonts}>
      <ElementSelect data={load.data} />
    </div>
  );
}
