"use client";

import { useState, useTransition } from "react";

import {
  addStudentToTeam,
  giveShiftHighRoles,
  setStudentStatus,
} from "@/app/admin/shift/high/students/actions";
import { ENROLLMENT_LABELS, ENROLLMENT_STATUSES, type EnrollmentStatus } from "@/lib/supabase/shift-high-enrollments";

export type StudentRowData = {
  id: string;
  /** The email they sign in with. */
  email: string | null;
  /** The profile's email, when it differs from the login's. */
  otherEmail: string | null;
  name: string;
  /** Signed in with Discord, or linked it at /shift-high/discord. */
  hasDiscord: boolean;
  /** An older ID saved on the profile, without a Discord login. */
  savedDiscord: boolean;
  /** In the PassionSeed Discord server: true, false, or null when unknown. */
  inServer: boolean | null;
  team: { id: string; name: string } | null;
  status: EnrollmentStatus | null;
};

type Option = { id: string; name: string };

const INVITE = "https://discord.gg/WE6Wqmqrrp";

/** One student: status, Discord, roles and team, each one tap. */
export function StudentRow({ row, teams, teamRoles }: { row: StudentRowData; teams: Option[]; teamRoles: Option[] }) {
  const [status, setStatus] = useState<EnrollmentStatus | "">(row.status ?? "");
  const [teamRole, setTeamRole] = useState("");
  const [teamId, setTeamId] = useState(row.team?.id ?? "");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const run = (work: () => Promise<{ ok: true; message?: string } | { ok: false; error: string }>, done?: string) =>
    start(async () => {
      try {
        const result = await work();
        setNote(result.ok ? { ok: true, text: result.message ?? done ?? "บันทึกแล้ว" } : { ok: false, text: result.error });
      } catch {
        setNote({ ok: false, text: "ไม่สำเร็จ ลองอีกครั้ง" });
      }
    });

  return (
    <li className="space-y-3 p-3 sm:p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-semibold">
          {row.name}
          {/* Unpaid blocks nothing (team, board, roles all work); it only shows. */}
          {status === "unpaid" && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">ยังไม่จ่าย</span>}
        </p>
        <p className="break-all text-sm text-muted-foreground">{row.email ?? "ไม่มีอีเมลล็อกอิน"}</p>
      </div>
      {row.otherEmail && (
        <p className="break-all text-sm text-amber-700">
          อีเมลในโปรไฟล์ต่างจากที่ใช้ล็อกอิน ({row.otherEmail}) เช็กกับนักเรียนก่อนใส่ทีม
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {/* Status */}
        <label className="grid gap-1 text-sm">
          <span className="text-muted-foreground">สถานะ</span>
          <select
            className="rounded-md border px-2 py-2 text-base"
            value={status}
            disabled={pending}
            onChange={(e) => {
              const next = e.target.value as EnrollmentStatus;
              setStatus(next);
              run(() => setStudentStatus(row.id, next), "บันทึกสถานะแล้ว");
            }}
          >
            <option value="" disabled>
              ยังไม่ได้ตั้ง
            </option>
            {ENROLLMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ENROLLMENT_LABELS[s]}
              </option>
            ))}
          </select>
        </label>

        {/* Team */}
        <div className="grid gap-1 text-sm">
          <span className="text-muted-foreground">ทีม {row.team ? `· ตอนนี้: ${row.team.name}` : "· ยังไม่มี"}</span>
          <div className="flex gap-2">
            <select className="min-w-0 flex-1 rounded-md border px-2 py-2 text-base" value={teamId} onChange={(e) => setTeamId(e.target.value)} disabled={pending}>
              <option value="">เลือกทีม</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="rounded-md border px-3 py-2"
              disabled={pending || !teamId || teamId === row.team?.id}
              onClick={() => run(() => addStudentToTeam(row.id, teamId))}
            >
              ใส่ทีม
            </button>
          </div>
        </div>
      </div>

      {/* Discord */}
      <div className="grid gap-2 text-sm">
        <span className="text-muted-foreground">
          Discord ·{" "}
          {row.hasDiscord ? (
            <>
              ล็อกอินด้วย Discord แล้ว
              {row.inServer === false && (
                <>
                  {" "}· <b className="text-amber-700">ยังไม่ได้เข้า Discord</b>{" "}
                  <a className="underline" href={INVITE} target="_blank" rel="noopener">
                    ลิงก์เชิญ
                  </a>
                </>
              )}
            </>
          ) : (
            <b className="text-amber-700">{row.savedDiscord ? "มี ID เก่าในโปรไฟล์ แต่ยังไม่ได้เชื่อมด้วยการล็อกอิน" : "ยังไม่ลิงก์"}</b>
          )}
        </span>

        {!row.hasDiscord && (
          <p>
            ให้นักเรียนล็อกอินแล้วเปิด <b>passionseed.org/shift-high/discord</b> เพื่อเชื่อม Discord ก่อน แล้วโหลดหน้านี้ใหม่
          </p>
        )}

        {row.hasDiscord && (
          <div className="flex flex-wrap gap-2">
            <select className="min-w-0 flex-1 rounded-md border px-2 py-2 text-base" value={teamRole} onChange={(e) => setTeamRole(e.target.value)} disabled={pending}>
              <option value="">role ทีม (ไม่ใส่ก็ได้)</option>
              {teamRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="rounded-md bg-foreground px-3 py-2 text-background"
              disabled={pending}
              onClick={() => run(() => giveShiftHighRoles(row.id, teamRole || undefined))}
            >
              ให้ role SHIFT High R1
            </button>
          </div>
        )}
      </div>

      {note && <p className={`text-sm ${note.ok ? "text-emerald-700" : "text-red-700"}`}>{note.text}</p>}
    </li>
  );
}
