import { demoBeforeStart } from "./research-demo";
import type { HomeData } from "./home-facts";
import { homeMoments } from "./home-phase";
import { parseElement } from "./team-element";

/**
 * Made-up homes for /hackathon/elemental/home/demo, one per phase and step,
 * so every state can be clicked through on a preview. The moment shown is
 * picked inside each phase from the programme (home-phase.ts), never typed.
 *
 * ?phase=before&step=discord|team|name (left out: the save-the-date card)
 * ?phase=opening
 * ?phase=workshops&live=1
 * ?phase=build&island=1
 * ?phase=handin&step=consent|handin|done
 * ?phase=after&step=judging|demo
 * ?state=signedout|notfound, &element=fire|water|earth|air|aether|none
 * &island=1 and &mentors=1 turn on the island and the mentors page, so the
 * next-steps cards under the main card show. &conflict=1 shows a Discord account
 * that already holds another sign-up's island seat (only the line to ask staff).
 */

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export type DemoQuery = Record<string, string | undefined>;

export function demoNow(q: DemoQuery): Date {
  const m = homeMoments();
  switch (q.phase) {
    case "opening":
      return new Date(m.openAt.getTime() + HOUR / 2);
    case "workshops":
      return q.live === "1" ? new Date(m.workshops[0].at.getTime() + HOUR / 2) : new Date(m.workshops[0].at.getTime() - 3 * HOUR);
    case "build":
      return new Date(m.buildFrom.getTime() + DAY + 12 * HOUR);
    case "handin":
      return new Date(m.handInAt.getTime() - 5 * HOUR);
    case "after":
      return q.step === "demo" ? new Date(m.demoDayFrom.getTime() + 10 * HOUR) : new Date(m.judgeFrom.getTime() + 12 * HOUR);
    default:
      return new Date(m.openAt.getTime() - 2 * DAY - 7 * HOUR);
  }
}

export function demoHome(q: DemoQuery): HomeData {
  const step = q.step;
  const before = !q.phase || q.phase === "before";
  const needsTeam = before && step === "team";
  const noDiscord = before && step === "discord";
  const unnamed = before && step === "name";
  const team = needsTeam
    ? { id: "demo", name: "ทีมมิว", inviteCode: "0123456789ab", roster: [{ name: "มิว", paid: true }], spotsLeft: 4 }
    : { id: "demo", name: "ทีมมิว", inviteCode: "0123456789ab", roster: [{ name: "มิว", paid: true }, { name: "ต้น", paid: true }, { name: "ฝน", paid: false }], spotsLeft: 2 };
  const beforeStart =
    q.phase === "handin"
      ? step === "consent"
        ? demoBeforeStart("waiting")
        : step === "done"
          ? demoBeforeStart("done")
          : { ...demoBeforeStart("done")!, handedIn: false }
      : demoBeforeStart(before ? "new" : "waiting");
  return {
    token: "demo",
    reg: {
      id: "demo",
      status: "paid",
      teamName: team.name,
      memberCount: 1,
      amountBaht: 149,
      memberNicknames: ["มิว"],
      team,
      isTeamStarter: true,
      teamPosition: 0,
      hasAccount: true,
      discordLinked: !noDiscord,
      discordJoined: !noDiscord,
      // &conflict=1: this Discord account already holds another sign-up's island seat.
      discordConflict: q.conflict === "1",
      contactEmailMasked: "mi•••@gmail.com",
      buddyPass: null,
      buddyOf: null,
      onBuddyPass: false,
      createdAt: "2026-11-28T10:00:00Z",
    },
    links: { line: "https://line.me/ti/g/demo", discord: "https://discord.gg/demo" },
    teamUpUrl: "https://line.me/ti/g2/demo",
    shareHref: before ? "/hackathon/join/demo/share" : null,
    islandUrl: q.island === "1" ? "/hackathon/elemental" : null,
    mentorsUrl: q.mentors === "1" ? "/hackathon/elemental/mentors" : null,
    boardName: unnamed ? null : "ไฟป่าลุกโชน",
    canName: true,
    beforeStart,
    element: q.element === "none" ? null : (parseElement(q.element) ?? "fire"),
  };
}
