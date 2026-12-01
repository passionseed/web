import type { BeforeStartData } from "@/components/hackathon/elemental/research/BeforeStart";

/** Made-up "ก่อนเริ่ม" states for the demo pay page (&start=new|waiting|done|group). */
export function demoBeforeStart(start: string | undefined): BeforeStartData | null {
  const member = { id: "demo", position: 1, name: "มิว", needsAnswers: true };
  if (start === "new") {
    return {
      solo: true,
      members: [{ ...member, parent: "not_sent", parentEmailMasked: null, parentLinkExpired: false, answered: false, researchCounts: false }],
      handedIn: false,
    };
  }
  if (start === "waiting") {
    return {
      solo: true,
      members: [{ ...member, parent: "waiting", parentEmailMasked: "m•••@gmail.com", parentLinkExpired: false, answered: true, researchCounts: false }],
      handedIn: false,
    };
  }
  if (start === "done") {
    return {
      solo: true,
      members: [{ ...member, parent: "agreed", parentEmailMasked: "m•••@gmail.com", parentLinkExpired: false, answered: true, researchCounts: true }],
      handedIn: true,
    };
  }
  if (start === "group") {
    // A group sign-up: no questionnaire, no research, only the parents.
    const teammate = { needsAnswers: false, answered: false, researchCounts: false, parentLinkExpired: false };
    return {
      solo: false,
      members: [
        { ...teammate, id: "demo-1", position: 1, name: "มิว", parent: "agreed", parentEmailMasked: "m•••@gmail.com" },
        { ...teammate, id: "demo-2", position: 2, name: "ต้น", parent: "not_sent", parentEmailMasked: null },
      ],
      handedIn: false,
    };
  }
  return null;
}
