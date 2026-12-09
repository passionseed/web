"use client";

import { RsvpForm } from "@/components/hackathon/elemental/demo-day-rsvp/RsvpForm";

const wait = () => new Promise((r) => setTimeout(r, 300));

/** The form with stand-in actions: nothing is saved. For review without a login. */
export function DemoForm() {
  return (
    <RsvpForm
      studentName="เด็กหญิงตัวอย่าง ทดสอบ"
      teamName="ทีมตัวอย่าง"
      parentLink="https://www.passionseed.org/hackathon/elemental/demo-day/parent/demo"
      late={false}
      initial={{ attending: null, parentSigned: null, letterWanted: false, letterSchool: "", letterFullNameTh: "", guests: [], letter: null }}
      actions={{
        chooseAttendance: async () => (await wait(), { ok: true }),
        saveDetails: async () => (await wait(), { ok: true, guestsAlreadyListed: 0 }),
        signHere: async () => (await wait(), { ok: true }),
      }}
    />
  );
}
