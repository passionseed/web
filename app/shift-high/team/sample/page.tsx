import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import m from "@/components/shift/high/map/map.module.css";
import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { CreateTeamForm } from "@/components/shift/high/team/CreateTeamForm";
import { Crew, type CrewMember } from "@/components/shift/high/team/Crew";
import { Flight } from "@/components/shift/high/team/Flight";
import { JoinTeamButton } from "@/components/shift/high/team/JoinTeamButton";
import s from "@/components/shift/high/team/team.module.css";
import { TeamView } from "@/components/shift/high/team/TeamView";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";
import { rocketColors } from "@/lib/shift-high/rocket";
import type { Submission, Team } from "@/lib/shift-high/teams";

export const metadata: Metadata = { title: "ทีมตัวอย่าง | SHIFT High", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATES = { alone: "New team", returned: "Sent back", waiting: "Waiting", danger: "Black hole", join: "Join", create: "Create" } as const;
type State = keyof typeof STATES;

const NAME = "ทีมทดลอง";
const PROJECT = "แอปช่วยวางแผนอ่านหนังสือก่อนสอบ";
const SEED = 1234567;
const PEOPLE: CrewMember[] = ["เอ", "บี", "ซี"].map((name) => ({ id: name, name, avatarUrl: null }));

function answer(station: number, status: Submission["status"], note: string | null = null): Submission {
  const submittedAt = `2027-01-0${station + 3}T11:00:00Z`;
  return { id: String(station), teamId: "sample", station, whiteboardId: null, submittedBy: null, submittedAt, status, reviewedBy: null, reviewedAt: null, note };
}

const TEAMS: Record<"alone" | "returned" | "waiting" | "danger", { station: number; answers: Submission[] }> = {
  alone: { station: 1, answers: [] },
  returned: { station: 2, answers: [answer(2, "returned", "คนที่เจอหนักสุดคือใคร ลองเล่าคนจริงสักคนที่คุยมา"), answer(1, "approved")] },
  waiting: { station: 3, answers: [answer(3, "pending"), answer(2, "approved"), answer(1, "approved")] },
  danger: { station: 2, answers: [answer(1, "approved")] },
};

function Sample({ state }: { state: State }) {
  if (state === "create") {
    return (
      <ShiftHighShell tab="team" title="สร้างทีม" lead="สร้างทีมแล้วได้ไวท์บอร์ดของทีมทันที เพื่อนในทีมมีลิงก์ชวนแล้ว? เปิดลิงก์นั้นเลย ไม่ต้องสร้างใหม่" showMentor={false}>
        <CreateTeamForm />
      </ShiftHighShell>
    );
  }
  if (state === "join") {
    return (
      <ShiftHighShell tab="team" title={`เข้าทีม ${NAME}`} lead={PROJECT} showMentor={false}>
        <Flight station={1}>
          <Rocket className={s.rocket} design={rocketColors(SEED)} idPrefix="join-rocket" />
        </Flight>
        <JoinTeamButton token="sample" />
        <p className={s.soft} style={{ margin: "8px 0 24px" }}>
          เข้าแล้ววาดบนบอร์ดทีมได้เลย
        </p>
        <h2 className={s.h}>คนในทีม</h2>
        <Crew people={PEOPLE} />
      </ShiftHighShell>
    );
  }
  const { station, answers } = TEAMS[state];
  const parked = state === "danger";
  const team: Team = {
    id: "sample",
    name: NAME,
    project: PROJECT,
    whiteboardId: "sample",
    station,
    dangerSince: parked ? "2027-01-05T10:00:00Z" : null,
    dangerNote: parked ? "หาคนคุยไม่ได้" : null,
    inviteToken: "sample",
    createdAt: "2027-01-04T10:00:00Z",
  };
  return (
    <TeamView
      team={team}
      isMentor={false}
      memberNames={state === "alone" ? PEOPLE.slice(0, 1) : PEOPLE}
      answers={answers}
      board={{ id: "sample", title: NAME }}
      boards={[]}
      shipSeed={SEED}
    />
  );
}

/**
 * The team pages with a made-up team, for looking at them on a PR preview. Previews run without the
 * service role key, so the real pages can't load there. 404 on production and staging.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  if (!demoPagesAllowed()) notFound();
  const { state } = await searchParams;
  const current: State = state && Object.hasOwn(STATES, state) ? (state as State) : "alone";
  return (
    <>
      <nav className={m.page} style={{ minHeight: 0, display: "flex", flexWrap: "wrap", gap: 8, padding: "10px 20px" }} aria-label="Sample states">
        {(Object.keys(STATES) as State[]).map((key) => (
          <Link key={key} className={`${m.btn} ${m.small} ${key === current ? "" : m.ghost}`} href={`?state=${key}`}>
            {STATES[key]}
          </Link>
        ))}
      </nav>
      <Sample key={current} state={current} />
    </>
  );
}
