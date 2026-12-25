/**
 * The shared shapes behind /next: one made-up canal town where young people make
 * things for real people.
 *
 * Two rules hold everywhere:
 * 1. Evidence is only ever added. Nobody edits or deletes a line, so "kept" on day 5
 *    and "stopped, because..." on day 12 both stay.
 * 2. Stage, proof and "what opens" are worked out from evidence, never typed in.
 *
 * Tonight the world lives in the browser (lib/next/world/store.tsx). The note on each
 * type names the table it would use later.
 */

/** "2027-01-18" */
export type Day = string;
/** "2027-01-18T16:40", the town's own time. Never the real clock. */
export type Moment = string;

export type Role = "maker" | "partner" | "parent" | "mentor" | "visitor";

/**
 * Words a person typed for someone on the other side (an adult for a maker, or a maker
 * for an adult). The other side sees them only once our team has read them. Buttons are
 * our own words and don't need this.
 */
export interface Words {
  text: string;
  byId: string;
  checked: boolean;
  /** Read and not passed on. The writer is told kindly. */
  hidden?: boolean;
}

/** Later: profiles, shift_high_profiles, mentor_profiles. */
export interface Person {
  id: string;
  /** A nickname only. Never a surname, school, photo or contact. */
  nick: string;
  role: Role;
  teamId?: string;
  /** The building this person is found in. */
  placeId?: string;
  /** For a maker: the parent who can see and allow sharing. */
  parentId?: string;
  /** Our team: reads requests and typed words before they reach anyone. */
  canCheck?: boolean;
  /** Makers only. "shared" needs a parent's yes. Missing means private. */
  sharing?: "private" | "asked" | "shared";
  /** Confirmed lines and decisions this person has already seen on a record, so each one is news once. */
  seenInk?: string[];
  look: Look;
}

/** How a person is drawn in the town and beside their name. */
export interface Look {
  hair: "short" | "bob" | "long" | "bun" | "cap" | "curly";
  hairColor: string;
  skin: string;
  top: string;
}

export type PlaceKind =
  | "noodles"
  | "foodboat"
  | "school"
  | "farm"
  | "laundry"
  | "clinic"
  | "pier"
  | "market"
  | "workshop"
  | "home"
  | "sala";

/** A building in the town. Later: a partner's profile row. */
export interface Place {
  id: string;
  name: string;
  kind: PlaceKind;
  /** Which bank of the canal, and how far up it (0 is nearest the sea). */
  side: "left" | "right";
  row: number;
  behindGate?: boolean;
}

export type NeedKind = "talked-first" | "handed-over" | "fixed-after-feedback" | "partner-decided" | "kept";
/** What a team must have done before this problem opens to them. No points, no levels. */
export interface Need {
  kind: NeedKind;
  count: number;
}

export type DayPart = "morning" | "afternoon" | "evening";
export interface Meet {
  date: Day;
  time: string;
}

/** Later: a new table; the closest today is hackathon_gallery_products plus elemental problem content. */
export interface Problem {
  id: string;
  ownerId: string;
  placeId: string;
  /** An entry in lib/next/problems (our own list of real annoyances), or "other". */
  kindId: string;
  title: string;
  /** Weekdays it happens. 0 is Sunday. */
  days: number[];
  /** The owner's own guesses. Always shown as guesses. */
  timesPerDay: number;
  minutesEach: number;
  bahtEach: number;
  /** What they do about it today. */
  today: string;
  ownWords?: Words;
  /** The title or "today" was typed. Not up in the town until our team has read it (problems/hold.ts). */
  hold?: Words;
  /** When a team may come. Picked by the owner when they put it up. */
  freeTimes: DayPart[];
  /** Days the owner really counted: one number a day, and 0 is a real answer. No mark means not counted. */
  marks: { date: Day; times: number }[];
  needs: Need[];
  state: "open" | "taken" | "closed";
  /** Closed without a team because the owner took it down. */
  takenDown?: boolean;
  /** Put up because another owner passed a tip on. */
  tipId?: string;
  postedAt: Moment;
}

/**
 * One owner telling another about a thing that works. It carries the thing and the
 * team's name, never a maker's contact. Later: an invitation link the owner sends.
 */
export interface Tip {
  id: string;
  fromId: string;
  toId: string;
  /** The project whose thing the first owner kept. */
  projectId: string;
  at: Moment;
  state: "new" | "posted" | "passed";
}

/** A team asking to work on a problem. Later: a new table, checked like shift_quest_reviews. */
export interface Request {
  id: string;
  problemId: string;
  teamId: string;
  /** The team's guess about what's really going on. */
  guess: Words;
  /** The button they tapped for why, and its words. */
  whyId: string;
  whyLine: string;
  why?: Words;
  ask: "talk10" | "watch20";
  /** Place, time and people are checked together, so our team clears a real visit. */
  meet: Meet;
  /** The owner already said yes to a new time; our team's pass books it. */
  ownerOk?: boolean;
  sentAt: Moment;
  state: "checking" | "held" | "withPartner" | "accepted" | "declined" | "closed";
  check?: { byId: string; at: Moment; items: Record<string, boolean>; note?: string };
  answer?: string;
}

/** Later: shift_high_teams and shift_high_team_members. */
export interface Team {
  id: string;
  name: string;
  boat: "orange" | "blue" | "green";
  memberIds: string[];
  mentorId?: string;
  notes: { id: string; byId: string; at: Moment; text: string }[];
}

/** One finger-drawn line: x, y pairs inside a 300 x 220 frame. */
export interface Stroke {
  width: number;
  points: number[];
}
export interface Sketch {
  id: string;
  label: string;
  strokes: Stroke[];
  byId: string;
  /** What it would be made as. The kept sketch decides what the team builds. */
  form?: "screen" | "paper";
}

/** The four things a team can put together tonight. Each one really works (components/next/tools). */
export type Tool = ToolContent & {
  title: string;
  /** Larger words and buttons. */
  big: boolean;
  /** The same thing printed on paper instead of on a screen: the owner's choice between two sketches decides. */
  paper?: boolean;
};
type ToolContent =
  | { kind: "board"; who: string[]; what: string[] }
  | { kind: "answers"; pairs: { q: string; a: string }[] }
  | { kind: "counter"; items: string[] }
  | { kind: "rounds"; items: string[] };
export type ToolKind = Tool["kind"];

/** What the handed-over thing remembers while people use it. */
export interface ToolState {
  tickets: { id: string; who: string; what: string[]; at: Moment; doneAt?: Moment }[];
  counts: Record<Day, Record<string, number>>;
  done: Record<Day, Record<string, Moment>>;
  opened: Record<string, number>;
  /** Taps by the partner only, per day. Makers trying it out never count. */
  uses: Record<Day, number>;
}

export interface Handover {
  version: number;
  at: Moment;
  byId: string;
  /** Who really made it. */
  who: string[];
  tool: Tool;
  whatToTry: string;
  sample?: boolean;
  /** What is really different from the last version, worked out by changesBetween(). */
  changed?: string;
  /** What the team typed itself. Until พี่แนน has read it, this version hasn't arrived. */
  words?: Words;
}

export interface Trial {
  version: number;
  task: string;
  startDate: Day;
  days: 1 | 5;
  /** The line agreed before day 1: when to go on, change or stop. */
  line: string;
}

export interface Decision {
  id: string;
  projectId: string;
  byId: string;
  at: Moment;
  choice: "keep" | "fix" | "stop";
  /** The button they tapped: its id and its words. */
  whyId: string;
  why: string;
  note?: Words;
}

/** Later: shift_quest_projects, with the whiteboard as the team's room. */
export interface Project {
  id: string;
  problemId: string;
  teamId: string;
  startedAt: Moment;
  /** The team brought the thing it finished there. No new sketches: the owner can try the real one. */
  fromProjectId?: string;
  meet?: Meet;
  /** One sentence: what will be different for this person. */
  promise?: Words;
  /** The maker shares two. */
  sketches: Sketch[];
  /** What the team typed on its sketches. พี่แนน reads it before the owner sees them. */
  sketchWords?: Words;
  sketchSample?: boolean;
  /** The partner crosses one out. */
  sketchAnswer?: { cannotUseId: string; whyId: string; why: string; note?: Words; at: Moment };
  /** What the team is putting together now. */
  draft?: Tool;
  handovers: Handover[];
  trial?: Trial;
  tryDays: { date: Day; version: number; result: "used" | "stuck" | "notUsed"; note?: Words }[];
  /** Added to, never changed. */
  decisions: Decision[];
  tool: ToolState;
}

/** Worked out by stageOf() in lib/next/world/select.ts. */
export type Stage =
  | "talk"
  | "visit"
  | "sketch"
  /** The team typed its own words, and พี่แนน hasn't read them yet. */
  | "checking"
  | "choosing"
  | "build"
  | "agree"
  | "trying"
  | "fixing"
  | "kept"
  | "stopped";

export type EvidenceKind = "talk" | "visit" | "sketch" | "build" | "try" | "fix" | "decision";

export interface Confirmation {
  byId: string;
  at: Moment;
  agrees: boolean;
  words?: Words;
}

/** Later: elemental_evidence_log and shift_quest_submissions. */
export interface Evidence {
  id: string;
  projectId: string;
  kind: EvidenceKind;
  /** When it happened, and when it was written down. */
  at: Moment;
  recordedAt: Moment;
  /** The people who really did it, not the whole team by default. */
  by: string[];
  /** Who from our team was responsible, for a visit or a talk in person. */
  adultId?: string;
  /** Filled in with the sample button in the preview, so it's never mistaken for real work. */
  sample?: boolean;
  /** One plain line in our own words, safe for everyone on the project. */
  what: string;
  /** What the maker took from it, in their words. */
  learned?: Words;
  artifact?: Artifact;
  /** A fix points at the try or decision it answers. */
  answers?: string;
  confirmations: Confirmation[];
  /** "If I did it again". Shown as the maker's own view, never as proof. */
  reflections: (Words & { at: Moment })[];
}

export type Artifact =
  | { type: "count"; label: string; count: number; minutes: number }
  | { type: "sketches"; sketchIds: string[] }
  | { type: "handover"; version: number }
  | { type: "tryDay"; date: Day; result: "used" | "stuck" | "notUsed"; uses: number }
  | { type: "decision"; decisionId: string };

/** A mentor's question to a team, answered in the team's space. Later: elemental_team_notes. */
export interface MentorQuestion {
  id: string;
  projectId: string;
  byId: string;
  at: Moment;
  text: string;
  answer?: { byId: string; at: Moment; text: string; changedPlan: boolean };
}

/** A visitor's question about a maker. Goes to our team, never to the maker. */
export interface Inquiry {
  id: string;
  visitorId: string;
  makerId: string;
  question: string;
  at: Moment;
  state: "withStaff" | "answered";
}

export type TownEventKind =
  | "posted"
  | "asked"
  | "checked"
  | "accepted"
  | "declined"
  | "talked"
  | "visited"
  | "sketched"
  | "chose"
  | "handedOver"
  | "agreed"
  | "used"
  | "stuck"
  | "fixed"
  | "kept"
  | "wantsFix"
  | "stopped"
  | "confirmed"
  | "mentorAsked"
  | "teamAnswered"
  | "gateOpened"
  | "shared"
  | "told"
  | "newDay";

/** One thing that happened. The town moves only because of these. */
export interface TownEvent {
  id: string;
  at: Moment;
  kind: TownEventKind;
  /** Where it shows. */
  placeId?: string;
  teamId?: string;
  personId?: string;
  problemId?: string;
  projectId?: string;
  /** One short Thai line, safe for everyone. */
  line: string;
}

export interface World {
  version: number;
  now: Moment;
  /** Makes ids. */
  seq: number;
  people: Person[];
  places: Place[];
  problems: Problem[];
  requests: Request[];
  teams: Team[];
  projects: Project[];
  evidence: Evidence[];
  questions: MentorQuestion[];
  inquiries: Inquiry[];
  tips: Tip[];
  events: TownEvent[];
}

/** The one thing waiting for a person: a line, and where to go. */
export interface Waiting {
  id: string;
  line: string;
  /** The button's words, a verb. */
  button: string;
  href: string;
  placeId?: string;
  /** Who is waiting, if it's a person. */
  fromId?: string;
  since: Moment;
}
