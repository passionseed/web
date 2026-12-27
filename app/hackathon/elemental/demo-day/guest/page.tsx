import type { Metadata } from "next";

import { demoDayFacts, GUEST_COPY } from "@/components/hackathon/elemental/demo-day/copy";
import { GuestForm } from "@/components/hackathon/elemental/demo-day/GuestForm";
import { MapLink } from "@/components/hackathon/elemental/demo-day/VenueLinks";
import { Body, H1, Page, v } from "@/components/hackathon/elemental/share/ui";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

export const metadata: Metadata = {
  title: `${GUEST_COPY.titleEn} | ${ELEMENTAL.edition} Hackathon`,
  description: "ลงทะเบียนผู้ร่วมงาน Demo Day เพื่อให้ทีมงานเตรียมป้ายชื่อ",
  // The link goes only to people the team invites.
  robots: { index: false, follow: false },
};

/**
 * Demo Day guest sign-up (HAC-121). Public, no login: press, partners, sponsors, judges,
 * teachers and parents sign up so staff can print name tags. The form posts through a
 * server action (./actions.ts); nothing is read back here.
 */
export default function ElementalDemoDayGuestPage() {
  const f = demoDayFacts();
  return (
    <Page surface="paper">
      <H1>{GUEST_COPY.title}</H1>
      <Body secondary className="mt-2">
        {GUEST_COPY.titleEn}
      </Body>
      <Body className="mt-6">
        {f.dateTh} · {f.timeTh}
        <br />
        {f.room} {f.buildingTh}
      </Body>
      <Body secondary className="mt-1">
        {f.dateEn} · {f.time} · {f.room}, {f.buildingEn}
      </Body>
      <div className="mt-1">
        <MapLink />
      </div>
      <Body className="mt-6">{GUEST_COPY.intro}</Body>
      <Body secondary className="mt-1">
        {GUEST_COPY.introEn}
      </Body>
      <div className="mt-8 border-t pt-8" style={{ borderColor: v.rule }}>
        <GuestForm />
      </div>
    </Page>
  );
}
