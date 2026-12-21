"use client";

import { useState, useTransition } from "react";

import {
  addStudentToTeam,
  findDiscordPeople,
  giveShiftHighRoles,
  linkDiscord,
  setStudentStatus,
} from "@/app/admin/shift/high/students/actions";
import { ENROLLMENT_LABELS, ENROLLMENT_STATUSES, type EnrollmentStatus } from "@/lib/supabase/shift-high-enrollments";

export type StudentRowData = {
  id: string;
  email: string | null;
  name: string;
  discordId: string | null;
  /** Signed in with Discord (the id comes from the login), not saved by staff. */
  discordFromLogin: boolean;
  /** In the PassionSeed Discord server: true, false, or null when unknown. */
  inServer: boolean | null;
  team: { id: string; name: string } | null;
  status: EnrollmentStatus | null;
};

type Option = { id: string; name: string };
type Person = { id: string; username: string; displayName: string | null; nick: string | null };

const INVITE = "https://discord.gg/WE6Wqmqrrp";

/** One student: status, Discord, roles and team, each one tap. */
export function StudentRow({ row, teams, teamRoles }: { row: StudentRowData; teams: Option[]; teamRoles: Option[] }) {
  const [status, setStatus] = useState<EnrollmentStatus | "">(row.status ?? "");
  const [discordId, setDiscordId] = useState(row.discordId);
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<Person[] | null>(null);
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
        <p className="break-all text-sm text-muted-foreground">{row.email ?? "ไม่มีอีเมล"}</p>
      </div>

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
          {discordId ? (
            <>
              ลิงก์แล้ว{row.discordFromLogin ? " (ล็อกอินด้วย Discord)" : ""}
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
            <b className="text-amber-700">ยังไม่ลิงก์</b>
          )}
        </span>

        {!discordId && (
          <div className="grid gap-2">
            <div className="flex gap-2">
              <input
                className="min-w-0 flex-1 rounded-md border px-3 py-2 text-base"
                placeholder="ชื่อผู้ใช้ Discord ของน้อง"
                value={query}
                autoCapitalize="none"
                onChange={(e) => setQuery(e.target.value)}
              />
              <button
                type="button"
                className="rounded-md border px-3 py-2"
                disabled={pending || query.trim().length < 2}
                onClick={() =>
                  start(async () => {
                    try {
                      const found = await findDiscordPeople(query);
                      if (found.ok) {
                        setPeople(found.people);
                        setNote(found.people.length ? null : { ok: false, text: "ไม่พบในเซิร์ฟเวอร์ ให้น้องเข้า Discord ก่อน" });
                      } else setNote({ ok: false, text: found.error });
                    } catch {
                      setNote({ ok: false, text: "ค้นใน Discord ไม่ได้" });
                    }
                  })
                }
              >
                หา
              </button>
            </div>
            {people && people.length > 0 && (
              <ul className="grid gap-1">
                {people.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="w-full rounded-md border px-3 py-2 text-left"
                      disabled={pending}
                      onClick={() =>
                        run(async () => {
                          const result = await linkDiscord(row.id, p.id);
                          if (result.ok) {
                            setDiscordId(p.id);
                            setPeople(null);
                          }
                          return result;
                        }, "ลิงก์ Discord แล้ว")
                      }
                    >
                      <b>{p.nick ?? p.displayName ?? p.username}</b> <span className="text-muted-foreground">@{p.username}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {discordId && (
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
              onClick={() => run(() => giveShiftHighRoles(discordId, teamRole || undefined))}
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
