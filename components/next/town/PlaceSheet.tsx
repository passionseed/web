"use client";

import Link from "next/link";
import type { Person, Place, World } from "@/lib/next/types";
import { Avatar } from "@/components/next/ui/Avatar";
import { Sheet } from "@/components/next/ui/Sheet";
import { liveProjectOf, personOf, problemOf, stageOf, teamOf } from "@/lib/next/world/select";
import { canSeeProblem, isUp } from "@/lib/next/problems/hold";
import { whereIs } from "@/lib/next/world/scene";
import type { Stage } from "@/lib/next/types";

/** What's going on, for anyone who walks past. */
export const STAGE_LINE: Record<Stage, string> = {
  talk: "กำลังจะไปคุยกัน",
  visit: "กำลังไปดูของจริง",
  sketch: "กำลังวาดแบบ",
  checking: "รอพี่แนนอ่านก่อนส่ง",
  choosing: "รอเจ้าของเลือกแบบ",
  build: "กำลังลงมือทำ",
  agree: "ของมาถึงแล้ว รอเริ่มลอง",
  trying: "เจ้าของกำลังลองใช้จริง",
  fixing: "กำลังแก้ตามที่บอก",
  kept: "เจ้าของใช้ต่อจริง",
  stopped: "ลองแล้วหยุด",
};

export function PlaceSheet({ world, me, place, onClose }: { world: World; me: Person | undefined; place: Place | undefined; onClose: () => void }) {
  return (
    <Sheet open={Boolean(place)} onOpenChange={(open) => { if (!open) onClose(); }} title={place?.name ?? ""}>
      {place && <Inside world={world} me={me} place={place} />}
    </Sheet>
  );
}

function Inside({ world, me, place }: { world: World; me: Person | undefined; place: Place }) {
  if (place.kind === "workshop") {
    return (
      <div className="nx-stack" style={{ gap: 8 }}>
        {world.teams.map((team) => {
          const project = liveProjectOf(world, team.id);
          const problem = problemOf(world, project?.problemId);
          return (
            <Link key={team.id} href={`/next/team/${team.id}`} className="nx-choice" style={{ textDecoration: "none" }}>
              <span style={{ display: "flex" }} aria-hidden>{team.memberIds.map((id) => <Avatar key={id} look={personOf(world, id)!.look} size={36} />)}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 600 }}>{team.name}</span>
                <span className="nx-small" style={{ display: "block", opacity: 0.8 }}>
                  {project && problem ? `${STAGE_LINE[stageOf(world, project)]} · ${personOf(world, problem.ownerId)?.nick}` : whereIs(world, team) === "sala" ? "รอพี่แนนดูให้" : "กำลังหาเรื่องใหม่"}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    );
  }

  if (place.kind === "sala") {
    return (
      <div className="nx-stack">
        <p style={{ margin: 0 }}>พี่แนนอยู่ตรงนี้ ทุกทีมที่จะไปหาใคร ต้องผ่านพี่แนนก่อน</p>
        {me?.canCheck && <Link href="/next/problems/check" className="nx-btn">ไปที่โต๊ะตรวจ</Link>}
      </div>
    );
  }

  if (place.kind === "home") {
    return (
      <div className="nx-stack">
        <p style={{ margin: 0 }}>แม่ของมายด์เห็นทุกอย่างที่มายด์ไปทำมาจริงๆ</p>
        {me?.role === "parent" && <Link href="/next/parent" className="nx-btn">เข้าบ้าน</Link>}
      </div>
    );
  }

  const owner = world.people.find((person) => person.role === "partner" && person.placeId === place.id);
  const problems = world.problems.filter((problem) => problem.placeId === place.id && !problem.takenDown && (me ? canSeeProblem(world, problem, me.id) : isUp(problem))).reverse();
  return (
    <div className="nx-stack">
      {owner && (
        <div className="nx-row">
          <Avatar look={owner.look} size={44} />
          <span style={{ fontWeight: 600 }}>{owner.nick}</span>
        </div>
      )}
      {!problems.length && <p style={{ margin: 0 }}>ยังไม่ได้เล่าเรื่องอะไรให้ใครฟัง</p>}
      {me?.id === owner?.id && <Link href="/next/partner" className="nx-btn">เข้าร้าน</Link>}
      <div className="nx-stack" style={{ gap: 8 }}>
        {problems.map((problem) => {
          const project = world.projects.filter((item) => item.problemId === problem.id).at(-1);
          const href = project ? `/next/proof/${project.id}` : `/next/problems/${problem.id}`;
          return (
            <Link key={problem.id} href={href} className="nx-choice" style={{ textDecoration: "none" }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 600 }}>{problem.title}</span>
                <span className="nx-small" style={{ display: "block", opacity: 0.8 }}>
                  {project ? `${teamOf(world, project.teamId)?.name} · ${STAGE_LINE[stageOf(world, project)]}` : "ยังไม่มีทีมไหนรับ"}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
