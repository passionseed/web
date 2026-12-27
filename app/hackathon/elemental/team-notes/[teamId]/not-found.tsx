"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { EL_FONT, EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import { TEAM_NOTES_COPY as C } from "@/lib/hackathon/elemental/team-notes";

/**
 * The same 404 for everyone without access: signed out, another team's
 * student, or a team that doesn't exist, so it never says which. It offers a
 * sign-in, since staff opening a link from Discord may not be signed in yet.
 */
export default function TeamNotesNotFound() {
  const path = usePathname() ?? "/hackathon/elemental/home";
  return (
    <main className="min-h-screen" style={{ background: G.bg, color: G.text, fontFamily: EL_FONT.body }}>
      <div className="mx-auto max-w-[640px] px-5 pb-16 pt-8" lang="th">
        <h1 className="text-[28px] leading-[1.25]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
          {C.notFoundTitle}
        </h1>
        <p className="mt-3 text-[17px] leading-[1.55]" style={{ color: G.secondary }}>
          {C.notFoundBody}
        </p>
        <Link
          href={`/login?next=${encodeURIComponent(path)}`}
          className="mt-6 flex min-h-[56px] w-full items-center justify-center px-4 text-[18px]"
          style={{ background: G.action, color: G.actionInk, fontWeight: 500 }}
        >
          {C.signIn}
        </Link>
      </div>
    </main>
  );
}
