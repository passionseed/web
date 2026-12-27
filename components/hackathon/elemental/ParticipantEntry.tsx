"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * Once sign-up has closed, the landing page is where participants come back
 * to: every "สมัคร" spot becomes a way into the participants' home, and the
 * page says how many teams are hacking. The count comes from the server page
 * (null when it can't be read), through this context so the hero, sticky bar
 * and top bar don't all need a new prop.
 *
 * DRAFT copy [TH-REVIEW].
 */

import { PARTICIPANT_HOME_PATH, PARTICIPANT_SIGNIN_LABEL } from "./participant-path";

export { PARTICIPANT_HOME_PATH, PARTICIPANT_SIGNIN_LABEL };

const TeamsHackingContext = createContext<number | null>(null);

export function TeamsHackingProvider({ teams, children }: { teams: number | null; children: ReactNode }) {
  return <TeamsHackingContext.Provider value={teams}>{children}</TeamsHackingContext.Provider>;
}

/** Teams hacking right now, or null when unknown (or sign-up is still open). */
export function useTeamsHacking(): number | null {
  return useContext(TeamsHackingContext);
}

/** "124 ทีมกำลังแข่งอยู่ตอนนี้", or the plain closed line when the count is unknown. */
export function hackingLineTh(teams: number | null): string {
  return teams && teams > 0 ? `${teams.toLocaleString("th-TH")} ทีมกำลังแข่งอยู่ตอนนี้` : "ปิดรับสมัครแล้ว";
}
