import type { Metadata } from "next";
import type { ReactNode } from "react";

import { MentorDoorPicker } from "@/components/hackathon/elemental/mentors/MentorDoorPicker";
import { Body, Fine, H1, H2, ItemTitle, MeterTitle, Page, PrimaryButton, SkyBand, v } from "@/components/hackathon/elemental/share/ui";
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

/** The Elemental student pages' dark ground, as the lobby and the share pages: the sky band with the title, then the column. */
function Shell({ children }: { children: ReactNode }) {
  return (
    <Page surface="ground" sky={<SkyBand title={<H1>{DOOR_COPY.title}</H1>} lead={DOOR_COPY.lead} height={240} />}>
      <div lang="th">{children}</div>
    </Page>
  );
}

/** A hairline-ruled note, as the board's empty state. */
function Note({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mt-8 border-y py-5" style={{ borderColor: v.rule }}>
      {typeof children === "string" ? <Body>{children}</Body> : children}
      {action ? <div className="mt-5">{action}</div> : null}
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
            <PrimaryButton href={SIGN_IN_HREF} arrow>
              {DOOR_COPY.signInButton}
            </PrimaryButton>
          }
        >
          <ItemTitle as="p">{DOOR_COPY.signInTitle}</ItemTitle>
          <Body className="mt-1">{DOOR_COPY.signIn}</Body>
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
      <section className="border-y py-5" style={{ borderColor: v.rule }}>
        <MeterTitle>{DOOR_COPY.count(door.confirmed)}</MeterTitle>
        <Fine className="mt-1">{bookingTeamLabel(door.team)}</Fine>
      </section>

      {door.bookings.length ? (
        <section className="mt-10">
          <H2>{DOOR_COPY.upcomingHead}</H2>
          <ul className="mt-3">
            {door.bookings.map((b) => (
              <li key={b.bookingId} className="border-t py-3" style={{ borderColor: v.rule }}>
                <ItemTitle as="p">{b.mentorName}</ItemTitle>
                <Body secondary className="tabular-nums">
                  {mentorTimeLabel(b.slot)} · {b.status === "confirmed" ? DOOR_COPY.confirmed(b.room) : DOOR_COPY.pending}
                </Body>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!door.canBook ? <Note>{DOOR_COPY.atLimit(door.openLimit)}</Note> : null}
      {door.canBook && door.slots.length === 0 ? <Note>{DOOR_COPY.none}</Note> : null}

      <MentorDoorPicker owners={owners} others={others} ownerHead={DOOR_COPY.ownerHead(elementTh(door.team.element))} canBook={door.canBook} />

      <Fine className="mt-10">{DOOR_COPY.discordHint}</Fine>
    </Shell>
  );
}
