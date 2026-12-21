"use client";

import { useState, useTransition } from "react";

import { createMyTeam } from "@/app/shift-high/team/actions";
import m from "@/components/shift/high/map/map.module.css";
import { PROJECT_MAX, TEAM_NAME_MAX } from "@/lib/shift-high/teams";

import s from "./team.module.css";

export type BoardOption = { id: string; title: string };

/** Makes a team. The board the team made on /whiteboard can be attached now or later. */
export function CreateTeamForm({ boards }: { boards: BoardOption[] }) {
  const [name, setName] = useState("");
  const [project, setProject] = useState("");
  const [board, setBoard] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          setError(null);
          const result = await createMyTeam({ name, project, board });
          if (!result.ok) setError(result.error);
        });
      }}
    >
      <label className={s.field}>
        <span>ชื่อทีม</span>
        <input className={m.input} value={name} onChange={(e) => setName(e.target.value)} maxLength={TEAM_NAME_MAX} required />
      </label>
      <label className={s.field}>
        <span>ทีมกำลังทำอะไร (เล่าสั้นๆ ไว้ก่อน แก้ทีหลังได้)</span>
        <input className={m.input} value={project} onChange={(e) => setProject(e.target.value)} maxLength={PROJECT_MAX} />
      </label>
      <BoardPicker boards={boards} value={board} onChange={setBoard} />
      <div className={s.row}>
        <button className={m.btn} type="submit" disabled={pending || !name.trim()}>
          {pending ? "กำลังสร้าง" : "สร้างทีม"}
        </button>
      </div>
      {error && <p className={m.error}>{error}</p>}
    </form>
  );
}

/** Pick one of my boards, or paste the board's link (a teammate may own it). */
export function BoardPicker({ boards, value, onChange }: { boards: BoardOption[]; value: string; onChange: (v: string) => void }) {
  const known = boards.some((b) => `/whiteboard/${b.id}` === value);
  return (
    <>
      {boards.length > 0 && (
        <label className={s.field}>
          <span>ไวท์บอร์ดของทีม (บอร์ดที่คุณสร้าง)</span>
          <select className={m.input} value={known ? value : ""} onChange={(e) => onChange(e.target.value)}>
            <option value="">เลือกบอร์ด หรือวางลิงก์ด้านล่าง</option>
            {boards.map((b) => (
              <option key={b.id} value={`/whiteboard/${b.id}`}>
                {b.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className={s.field}>
        <span>{boards.length > 0 ? "หรือวางลิงก์บอร์ด" : "ลิงก์ไวท์บอร์ดของทีม"}</span>
        <input
          className={m.input}
          value={known ? "" : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="passionseed.org/whiteboard/..."
          inputMode="url"
        />
      </label>
    </>
  );
}
