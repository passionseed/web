import type { Metadata } from "next";
import { cookies, headers } from "next/headers";

import { COPY } from "@/components/hackathon/elemental/demo-day-rsvp/copy";
import { RsvpForm } from "@/components/hackathon/elemental/demo-day-rsvp/RsvpForm";
import { HomeSignIn } from "@/components/hackathon/elemental/home/HomeSignIn";
import { Muted, Page } from "@/components/hackathon/elemental/research/ui";
import { demoDayParentLink } from "@/lib/hackathon/elemental/demo-day-parent-link";
import { isLate } from "@/lib/hackathon/elemental/demo-day-rsvp";
import { testTokenFrom } from "@/lib/hackathon/elemental/demo-day-test-session";
import { findTestStudent } from "@/lib/supabase/elemental-demo-day-testers";
import { lettersReady } from "@/lib/hackathon/elemental/demo-day-letter";
import { loadLetter, loadLetterSettings, studentsOpen } from "@/lib/supabase/elemental-demo-day-letters";
import { findInvitedStudent, loadMyGuests, loadRsvp } from "@/lib/supabase/elemental-demo-day-rsvp";
import { createClient } from "@/utils/supabase/server";

import { chooseAttendance, saveDetails, signHere } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Demo Day | Elemental Hackathon",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** The Demo Day form for students on invited teams (Angpao, 2026-12-09). */
export default async function DemoDayRsvpPage() {
  // A staff test link (cookie) opens the real form as a made-up test student.
  const testToken = testTokenFrom((await cookies()).getAll());
  const testStudent = testToken ? await findTestStudent(testToken).catch(() => null) : null;
  const {
    data: { user },
  } = testStudent ? { data: { user: null } } : await (await createClient()).auth.getUser();
  if (!user && !testStudent) {
    return (
      <Page eyebrow={COPY.eyebrow} title={COPY.title}>
        <Muted>{COPY.signIn}</Muted>
        <HomeSignIn next="/hackathon/elemental/demo-day" />
      </Page>
    );
  }

  // Real students only once Angpao opens it (ELEMENTAL_DEMO_DAY_STUDENTS=open); test links always.
  if (!testStudent && !(await studentsOpen().catch(() => false))) {
    return (
      <Page eyebrow={COPY.eyebrow} title={COPY.title}>
        <p>{COPY.notOpenYet}</p>
      </Page>
    );
  }
  const student = testStudent ?? (user ? await findInvitedStudent(user) : null);
  if (!student) {
    return (
      <Page eyebrow={COPY.eyebrow} title={COPY.notInvitedTitle}>
        <p>{COPY.notInvitedBody}</p>
      </Page>
    );
  }

  const [rsvp, guests, letter, letterSettings] = await Promise.all([
    loadRsvp(student.memberId),
    loadMyGuests(student.memberId),
    loadLetter(student.memberId).catch(() => null),
    loadLetterSettings().catch(() => null),
  ]);
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "www.passionseed.org"}`;

  return (
    <Page eyebrow={`${COPY.eyebrow} · ${student.teamName}`} title={COPY.title}>
      {student.test && <p className="text-sm font-semibold">{COPY.testBanner}</p>}
      <RsvpForm
        studentName={student.fullName || student.nickname || ""}
        teamName={student.teamName}
        parentLink={demoDayParentLink(origin, student.memberId)}
        late={isLate()}
        initial={{
          attending: rsvp ? rsvp.attending : null,
          parentSigned: rsvp?.parent_signed_at ? { name: rsvp.parent_name ?? "", at: rsvp.parent_signed_at } : null,
          letterWanted: rsvp?.letter_wanted ?? false,
          letterSchool: rsvp?.letter_school ?? "",
          letterFullNameTh: rsvp?.letter_full_name_th ?? "",
          guests,
          letter: letter ? { issued: true, ready: letterSettings ? lettersReady(letterSettings) : false } : null,
          ...(student.test ? { letterHref: "/hackathon/elemental/demo-day/test-letter" } : {}),
        }}
        actions={{ chooseAttendance, saveDetails, signHere }}
      />
    </Page>
  );
}
