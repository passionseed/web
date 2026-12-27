"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import styles from "./theme.module.css";

/**
 * On /shift-high, for a signed-in student already in a SHIFT High team: one tap to the team page
 * (PS-343). Payments are not linked to accounts, so team membership is what opens it; paid, contest
 * and promo-video teams all get it the same way. Shows nothing for anyone else.
 */
export function MyTeamLink() {
  const [team, setTeam] = useState<{ name: string } | null>(null);
  useEffect(() => {
    let live = true;
    fetch("/api/shift-high/my-team", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { team: { name: string } | null } | null) => {
        if (live && body?.team) setTeam(body.team);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  if (!team) return null;
  return (
    <Link className={styles.myTeam} href="/shift-high/team">
      <span>ทีม {team.name}</span>
      <b>ไปหน้าทีม</b>
    </Link>
  );
}
