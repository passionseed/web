"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Person } from "@/lib/next/types";
import { Page } from "@/components/next/ui/Page";
import { useWorld } from "@/lib/next/world/store";
import { AskSheet } from "./AskSheet";
import type { TeamNow } from "./mentor-logic";
import { TeamRow } from "./TeamRow";

/** Where everyone else belongs. */
export function homeOf(person: Person): string {
  switch (person.role) {
    case "maker": return `/next/team/${person.teamId}`;
    case "partner": return "/next/partner";
    case "parent": return "/next/parent";
    case "visitor": return "/next/people";
    case "mentor": return "/next/me";
  }
}

/** พี่แนน's page: the teams she looks after. */
export function MentorPage() {
  const { world, me, ready } = useWorld();
  const router = useRouter();
  const [asking, setAsking] = useState<{ teamId: string; now: TeamNow } | null>(null);
  const arrived = useRef(false);

  // Send someone else home only as they arrive. A later "switch person" already goes somewhere.
  useEffect(() => {
    if (!ready || arrived.current) return;
    arrived.current = true;
    if (me && me.role !== "mentor") router.replace(homeOf(me));
  }, [ready, me, router]);

  if (!me || me.role !== "mentor") {
    return (
      <Page title="ทีมที่ดูแล">
        <p>หน้านี้ของพี่เลี้ยง</p>
        <Link href={me ? homeOf(me) : "/next"} className="nx-btn">
          {me ? "ไปหน้าของคุณ" : "เลือกว่าเป็นใคร"}
        </Link>
      </Page>
    );
  }

  const teams = world.teams.filter((team) => team.mentorId === me.id);
  const asked = teams.find((team) => team.id === asking?.teamId);

  return (
    <Page title="ทีมที่ดูแล">
      {teams.length === 0 && <p className="nx-soft">ยังไม่มีทีมที่ดูแล</p>}
      {teams.map((team, index) => (
        <TeamRow key={team.id} world={world} team={team} index={index} onAsk={(now) => setAsking({ teamId: team.id, now })} />
      ))}
      {asked && asking && <AskSheet team={asked} now={asking.now} onClose={() => setAsking(null)} />}
    </Page>
  );
}
