"use client";

import { useTransition } from "react";

import { setStudentsOpenAction } from "@/app/admin/hackathon/demo-day/actions";

/** Whether real students on invited teams see the form (Angpao, 2026-12-09: closed until he says). */
export function DemoDayOpenSwitch({ open, invitedTeams }: { open: boolean; invitedTeams: number }) {
  const [pending, start] = useTransition();
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-sm ${open ? "border-emerald-500" : ""}`}>
      <span>
        {open
          ? `Open to students on ${invitedTeams} invited team${invitedTeams === 1 ? "" : "s"}: they see the card on their home page and can answer.`
          : "Closed to students: nobody sees the form yet. Test links still work."}
      </span>
      <button
        type="button"
        disabled={pending}
        className={`rounded-md px-3 py-1.5 text-sm disabled:opacity-50 ${open ? "border" : "bg-primary text-primary-foreground"}`}
        onClick={() => {
          if (!open && !window.confirm(`Open the Demo Day form to students on ${invitedTeams} invited team(s)?`)) return;
          start(() => setStudentsOpenAction(!open));
        }}
      >
        {open ? "Close" : "Open to invited students"}
      </button>
    </div>
  );
}
