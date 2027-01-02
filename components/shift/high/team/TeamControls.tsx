"use client";

import { useState, useTransition } from "react";

import { attachMyBoard, leaveMyTeam, makeMyTeamBoard, newInviteLink, updateMyTeam } from "@/app/shift-high/team/actions";
import m from "@/components/shift/high/map/map.module.css";
import { PROJECT_MAX, TEAM_NAME_MAX } from "@/lib/shift-high/teams";

import { BoardPicker, type BoardOption } from "./CreateTeamForm";
import s from "./team.module.css";

/** The invite link, copied in one tap. Members join with their own PassionSeed account. `main`: the page's main action. */
export function InviteLink({ path, main = false }: { path: string; main?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={s.invite}>
      <button
        type="button"
        className={main ? `${m.btn} ${s.primary}` : `${m.btn} ${m.ghost} ${s.tap}`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(`${window.location.origin}${path}`);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
          } catch {}
        }}
      >
        {copied ? "ก๊อปแล้ว" : "ก๊อปลิงก์ชวนเพื่อนเข้าทีม"}
      </button>
      <span className={s.soft}>เพื่อนกดลิงก์แล้วเข้าทีม และวาดบนบอร์ดทีมได้เลย</span>
    </div>
  );
}

export function EditTeam({ name, project }: { name: string; project: string | null }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ name, project: project ?? "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!open) {
    return (
      <button type="button" className={`${m.btn} ${m.ghost} ${m.small}`} onClick={() => setOpen(true)}>
        แก้ชื่อทีมหรือโปรเจกต์
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          setError(null);
          const result = await updateMyTeam(draft);
          if (result.ok) setOpen(false);
          else setError(result.error);
        });
      }}
    >
      <label className={s.field}>
        <span>ชื่อทีม</span>
        <input className={m.input} value={draft.name} maxLength={TEAM_NAME_MAX} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
      </label>
      <label className={s.field}>
        <span>ทีมกำลังทำอะไร</span>
        <input className={m.input} value={draft.project} maxLength={PROJECT_MAX} onChange={(e) => setDraft({ ...draft, project: e.target.value })} />
      </label>
      <div className={s.row}>
        <button className={`${m.btn} ${m.small}`} type="submit" disabled={pending}>
          บันทึก
        </button>
        <button className={`${m.btn} ${m.ghost} ${m.small}`} type="button" onClick={() => setOpen(false)}>
          ยกเลิก
        </button>
      </div>
      {error && <p className={m.error}>{error}</p>}
    </form>
  );
}

/** Attaches (or swaps) the team's whiteboard. */
export function AttachBoard({ boards, hasBoard }: { boards: BoardOption[]; hasBoard: boolean }) {
  const [open, setOpen] = useState(!hasBoard);
  const [link, setLink] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!open) {
    return (
      <button type="button" className={`${m.btn} ${m.ghost} ${m.small}`} onClick={() => setOpen(true)}>
        เปลี่ยนบอร์ด
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          setError(null);
          const result = await attachMyBoard(link);
          if (result.ok) {
            setLink("");
            setOpen(false);
          } else setError(result.error);
        });
      }}
    >
      <BoardPicker boards={boards} value={link} onChange={setLink} />
      <div className={s.row}>
        <button className={`${m.btn} ${m.small}`} type="submit" disabled={pending || !link.trim()}>
          ใช้บอร์ดนี้
        </button>
        {hasBoard && (
          <button className={`${m.btn} ${m.ghost} ${m.small}`} type="button" onClick={() => setOpen(false)}>
            ยกเลิก
          </button>
        )}
      </div>
      {error && <p className={m.error}>{error}</p>}
    </form>
  );
}

/** For a team without a board: make its fresh whiteboard now. */
export function MakeTeamBoard() {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div>
      <button
        type="button"
        className={`${m.btn} ${s.primary}`}
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const result = await makeMyTeamBoard();
            if (!result.ok) setError(result.error);
          })
        }
      >
        {pending ? "กำลังสร้างบอร์ด" : "สร้างไวท์บอร์ดของทีม"}
      </button>
      {error && <p className={m.error}>{error}</p>}
    </div>
  );
}

/** Makes a new invite link; the old one stops working. For a link that reached the wrong person. */
export function NewInviteLink() {
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className={s.row}>
      <button
        type="button"
        className={`${m.btn} ${m.ghost} ${m.small}`}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await newInviteLink();
            setDone(result.ok);
          })
        }
      >
        เปลี่ยนลิงก์ชวน
      </button>
      <span className={s.soft}>{done ? "ลิงก์เก่าใช้ไม่ได้แล้ว ก๊อปลิงก์ใหม่ด้านบน" : "ลิงก์เก่าจะใช้ไม่ได้ คนที่อยู่ในทีมแล้วยังอยู่"}</span>
    </div>
  );
}

export function LeaveTeam() {
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className={s.row}>
      {sure ? (
        <>
          <span className={s.soft}>ออกจากทีมแน่นะ</span>
          <button
            type="button"
            className={`${m.btn} ${m.ghost} ${m.small}`}
            disabled={pending}
            onClick={() =>
              start(async () => {
                const result = await leaveMyTeam();
                if (!result.ok) setError(result.error);
              })
            }
          >
            ออกจากทีม
          </button>
          <button type="button" className={`${m.btn} ${m.ghost} ${m.small}`} onClick={() => setSure(false)}>
            ไม่ออก
          </button>
        </>
      ) : (
        <button type="button" className={`${m.btn} ${m.ghost} ${m.small}`} onClick={() => setSure(true)}>
          ออกจากทีม
        </button>
      )}
      {error && <p className={m.error}>{error}</p>}
    </div>
  );
}
