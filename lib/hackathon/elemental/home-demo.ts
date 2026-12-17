import { demoBeforeStart } from "./research-demo";
import type { HomeData, HomeNameStyle } from "./home-facts";
import { homeMoments } from "./home-phase";
import type { StoryProofStatus } from "./story-proof";
import { parseElement } from "./team-element";
import type { TeamRoom } from "./team-room";
import { DEFAULT_STYLE } from "./team-style";
import { presetById } from "./team-style-presets";
import type { RsvpState } from "./demo-day-rsvp";

const RSVP_STATES: readonly string[] = ["none", "not_coming", "waiting_parent", "done"] satisfies RsvpState[];
function isRsvpState(v: string | undefined): v is RsvpState {
  return v !== undefined && RSVP_STATES.includes(v);
}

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
 * ?phase=after&step=judging|demo|certificate|nohandin (the day after Demo
 * Day: the certificate for a team that handed in, the hand-in for one that
 * didn't)
 * ?state=signedout|notfound, &element=fire|water|earth|air|aether|none
 * &island=1 and &mentors=1 turn on the island and the mentors page, so the
 * next-steps cards under the main card show. &conflict=1 shows a Discord account
 * that already holds another sign-up's island seat (only the line to ask staff).
 * The waiting-room preview and its style buttons:
 * &story=none (default: premium styles locked) | pending (a screenshot waiting
 * for staff) | unlocked (staff approved it: every style open, ไฟป่า saved) |
 * revoked (staff rejected it); &share=0: sharing closed (locked styles hide);
 * &look=off: no preview (the board hasn't launched). step=name shows an
 * unnamed team's placeholder.
 */

const STORY_STATES: readonly StoryProofStatus[] = ["none", "pending", "unlocked", "revoked"];

/** The made-up team's name style for the preview, by &story=. */
export function demoNameStyle(q: DemoQuery, boardName: string | null): HomeNameStyle | null {
  if (q.look === "off") return null;
  const storyProof = STORY_STATES.find((s) => s === q.story) ?? "none";
  const storyUnlocked = storyProof === "unlocked";
  return {
    key: "tdemo0home",
    boardName,
    style: storyUnlocked ? presetById("wildfire")!.style : DEFAULT_STYLE,
    devices: 3,
    storyUnlocked,
    storyProof,
    editable: true,
  };
}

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
      if (q.step === "certificate" || q.step === "nohandin") return new Date(m.demoDayFrom.getTime() + DAY + 10 * HOUR);
      return q.step === "demo" ? new Date(m.demoDayFrom.getTime() + 10 * HOUR) : new Date(m.judgeFrom.getTime() + 12 * HOUR);
    default:
      return new Date(m.openAt.getTime() - 2 * DAY - 7 * HOUR);
  }
}

/** &room=open|opening|none; by default the open room, with a teammate who still has to connect Discord. */
function demoTeamRoom(q: DemoQuery, needsTeam: boolean, noDiscord: boolean): TeamRoom | null {
  if (q.room === "none") return null;
  if (noDiscord) return { state: "connect" };
  const waitingFor = needsTeam ? [] : ["ต้น"];
  if (q.room === "opening") return { state: "opening", waitingFor };
  return { state: "open", url: "#", waitingFor };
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
      : q.phase === "after" && (step === "certificate" || step === "nohandin")
        ? { ...demoBeforeStart("done")!, handedIn: step === "certificate" }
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
      teamMembers: team.roster.map((m, i) => ({ id: `demo-${i}`, name: m.name, paid: m.paid, you: i === 0 })),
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
    shareHref: before && q.share !== "0" ? "/hackathon/join/demo/share?s=early" : null,
    islandUrl: q.island === "1" ? "/hackathon/elemental" : null,
    mentorsUrl: q.mentors === "1" ? "/hackathon/elemental/mentors" : null,
    // A preview never opens a real board.
    teamBoardUrl: q.board === "1" ? "#" : null,
    teamBoardOtherAccount: q.board === "other",
    boardName: unnamed ? null : "ไฟป่าลุกโชน",
    canName: true,
    beforeStart,
    element: q.element === "none" ? null : (parseElement(q.element) ?? "fire"),
    nameStyle: demoNameStyle(q, unnamed ? null : "ไฟป่าลุกโชน"),
    teamRoom: demoTeamRoom(q, needsTeam, noDiscord),
    // ?demoday=none|waiting_parent|done|not_coming previews an invited team's Demo Day cards.
    demoDay: isRsvpState(q.demoday) ? { state: q.demoday } : null,
  };
}
