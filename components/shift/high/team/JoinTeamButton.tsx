"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { joinTeamByInvite } from "@/app/shift-high/team/actions";
import m from "@/components/shift/high/map/map.module.css";

import s from "./team.module.css";

export function JoinTeamButton({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button
        type="button"
        className={`${m.btn} ${s.primary}`}
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const result = await joinTeamByInvite(token);
            if (result.ok) router.push("/shift-high/team");
            else setError(result.error);
          })
        }
      >
        {pending ? "กำลังเข้าทีม" : "เข้าทีมนี้"}
      </button>
      {error && <p className={m.error}>{error}</p>}
    </>
  );
}
