"use client";

import Link from "next/link";

import { PARTICIPANT_HOME_PATH, PARTICIPANT_SIGNIN_LABEL } from "@/components/hackathon/elemental/ParticipantEntry";

/**
 * The participants' way back to their team space, as on the old landing's hero
 * (same path, label and data-cta). A client file because ParticipantEntry is one,
 * and its constants can't be read from a server component.
 */
export function ParticipantSignIn() {
  return (
    <Link href={PARTICIPANT_HOME_PATH} data-cta="hero-participant" className="site-button-ghost">
      {PARTICIPANT_SIGNIN_LABEL} →
    </Link>
  );
}
