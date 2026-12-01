import type { BeforeStartData } from "@/components/hackathon/elemental/research/BeforeStart";

/** Made-up "ก่อนเริ่ม" states for the demo pay page (&start=new|waiting|done). */
export function demoBeforeStart(start: string | undefined): BeforeStartData | null {
  if (start === "new") {
    return {
      members: [{ id: "demo", position: 1, name: "มิว", parent: "not_sent", parentEmailMasked: null, parentLinkExpired: false, answered: false, researchCounts: false }],
      handedIn: false,
    };
  }
  if (start === "waiting") {
    return {
      members: [{ id: "demo", position: 1, name: "มิว", parent: "waiting", parentEmailMasked: "m•••@gmail.com", parentLinkExpired: false, answered: true, researchCounts: false }],
      handedIn: false,
    };
  }
  if (start === "done") {
    return {
      members: [{ id: "demo", position: 1, name: "มิว", parent: "agreed", parentEmailMasked: "m•••@gmail.com", parentLinkExpired: false, answered: true, researchCounts: true }],
      handedIn: true,
    };
  }
  return null;
}
