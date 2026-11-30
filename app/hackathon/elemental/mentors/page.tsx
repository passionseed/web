import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { MentorDoorPicker } from "@/components/hackathon/elemental/mentors/MentorDoorPicker";
import { DawnScene } from "@/components/projectseed/dawn-scene";
import { MENTOR_DOOR_PATH, mentorTimeLabel } from "@/lib/elemental/core/mentor";
import { DOOR_COPY, bookingTeamLabel, elementTh, groupDoor } from "@/lib/hackathon/elemental/mentor-door";
import { loadMentorDoor, type MentorDoorResult } from "@/lib/supabase/elemental-mentor-door";
import { createClient } from "@/utils/supabase/server";

// Open times change by the minute and depend on who is signed in.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "คุยกับ Mentor | Elemental Hackathon",
  description: "จองเวลาคุยกับเจ้าของโจทย์หรือ Mentor ให้ทั้งทีม",
  robots: { index: false, follow: false },
};

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="dawn-theme relative min-h-screen overflow-hidden font-bai-jamjuree antialiased" lang="th">
      <DawnScene />
      <main className="relative z-10 mx-auto w-full max-w-xl px-4 pb-10 pt-8 sm:pt-12">
        <h1 className="text-3xl font-semibold text-white sm:text-4xl">{DOOR_COPY.title}</h1>
        <p className="mt-3 text-base leading-relaxed text-slate-300">{DOOR_COPY.lead}</p>
        {children}
      </main>
    </div>
  );
}

function Note({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mt-8 rounded-2xl border border-white/10 bg-slate-950/55 p-5 text-base leading-relaxed text-slate-200">
      {children}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

const SIGN_IN_HREF = `/login?next=${encodeURIComponent(MENTOR_DOOR_PATH)}`;

async function loadFor(userId: string): Promise<MentorDoorResult | "error"> {
  try {
    return await loadMentorDoor(userId);
  } catch (error) {
    console.error(`[mentor door] page load failed: ${error instanceof Error ? error.message.split(":")[0] : "error"}`);
    return "error";
  }
}

/**
 * /hackathon/elemental/mentors (HAC-104): a signed-in paid student books a
 * problem owner's or mentor's open time on 6 to 9 Dec for their whole team,
 * the same door as /mentor in the team's Discord channel. The account is the
 * one the student linked on their paid page (Connect Discord); the server
 * finds the team from it.
 */
export default async function ElementalMentorsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <Shell>
        <Note
          action={
            <Link href={SIGN_IN_HREF} className="inline-flex min-h-12 items-center rounded-full bg-sky-400 px-6 text-base font-semibold text-slate-950 hover:bg-sky-300">
              {DOOR_COPY.signInButton}
            </Link>
          }
        >
          <p className="font-semibold text-white">{DOOR_COPY.signInTitle}</p>
          <p className="mt-1">{DOOR_COPY.signIn}</p>
        </Note>
      </Shell>
    );
  }

  const result = await loadFor(user.id);
  if (result === "error") {
    return (
      <Shell>
        <Note>{DOOR_COPY.unavailable}</Note>
      </Shell>
    );
  }
  if (result.state !== "ok") {
    const why = { no_signup: DOOR_COPY.noSignup, not_paid: DOOR_COPY.notPaid, no_team: DOOR_COPY.noTeam }[result.state];
    return (
      <Shell>
        <Note>{why}</Note>
      </Shell>
    );
  }

  const { door } = result;
  const { owners, others } = groupDoor(door);
  return (
    <Shell>
      <section className="mt-8 border-l-2 border-[#fed95c] pl-4">
        <p className="text-sm text-slate-400">{bookingTeamLabel(door.team)}</p>
        <p className="mt-1 text-2xl font-semibold text-[#fed95c]">{DOOR_COPY.count(door.confirmed)}</p>
      </section>

      {door.bookings.length ? (
        <section className="mt-8">
          <h2 className="text-xl font-semibold text-white">{DOOR_COPY.upcomingHead}</h2>
          <ul className="mt-3 space-y-2">
            {door.bookings.map((b) => (
              <li key={b.bookingId} className="rounded-xl border border-white/10 bg-slate-950/55 px-4 py-3">
                <p className="font-semibold text-white">{b.mentorName}</p>
                <p className="mt-0.5 text-sm tabular-nums text-slate-300">
                  {mentorTimeLabel(b.slot)} · {b.status === "confirmed" ? DOOR_COPY.confirmed(b.room) : DOOR_COPY.pending}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!door.canBook ? <Note>{DOOR_COPY.atLimit(door.openLimit)}</Note> : null}
      {door.canBook && door.slots.length === 0 ? <Note>{DOOR_COPY.none}</Note> : null}

      <MentorDoorPicker owners={owners} others={others} ownerHead={DOOR_COPY.ownerHead(elementTh(door.team.element))} canBook={door.canBook} />

      <p className="text-sm text-slate-400">{DOOR_COPY.discordHint}</p>
    </Shell>
  );
}
