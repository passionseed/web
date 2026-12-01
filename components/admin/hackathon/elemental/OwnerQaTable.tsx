"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QA_DATES, QA_MINUTES, qaPartsOf, qaStartTimes, type QaMinutes } from "@/lib/hackathon/elemental/owner-qa";

export type OwnerQaAdminRow = {
  org: string;
  name: string;
  element: string | null;
  startsAt: string;
  minutes: QaMinutes;
  savedAt: string;
  visible: boolean;
  awaitingApproval: boolean;
  host: string;
  meetUrl: string;
  staffUpdatedAt: string | null;
  overlaps: boolean;
};

export type OwnerQaMissing = { org: string; name: string; element: string | null; email: string | null; mentorOnly: boolean };

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Bangkok", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const until = (iso: string, minutes: number) =>
  new Date(Date.parse(iso) + minutes * 60_000).toLocaleTimeString("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" });

async function post(org: string, body: Record<string, unknown>): Promise<void> {
  const res = await fetch(`/api/admin/hackathon/owners/${encodeURIComponent(org)}/qa`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : `Save failed (${res.status})`);
}

/** One session: who and when, then host and Meet link to fill in, and a move form behind a toggle. */
function SessionRow({ row, onSaved }: { row: OwnerQaAdminRow; onSaved: () => void }) {
  const [host, setHost] = useState(row.host);
  const [meetUrl, setMeetUrl] = useState(row.meetUrl);
  const [moving, setMoving] = useState(false);
  const parts = qaPartsOf(row.startsAt);
  const [date, setDate] = useState(parts.date);
  const [time, setTime] = useState(parts.time);
  const [minutes, setMinutes] = useState<QaMinutes>(row.minutes);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const changedAfterStaff = row.staffUpdatedAt !== null && row.savedAt > row.staffUpdatedAt;

  async function run(body: Record<string, unknown>, done: string) {
    setBusy(true);
    setMessage(null);
    try {
      await post(row.org, body);
      setMessage({ ok: true, text: done });
      onSaved();
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : "Save failed" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <tr className="border-t align-top">
      <td className="p-3">
        <p className="font-medium tabular-nums">
          {when(row.startsAt)} to {until(row.startsAt, row.minutes)}
        </p>
        <p className="text-xs text-muted-foreground">{row.minutes} min</p>
      </td>
      <td className="p-3">
        <p className="font-medium">{row.name}</p>
        <p className="text-xs text-muted-foreground">
          {row.element ?? "no element"} · {row.org}
        </p>
        <div className="mt-1 flex flex-wrap gap-1">
          {row.overlaps && <Badge variant="destructive">overlaps another session</Badge>}
          {row.awaitingApproval && <Badge variant="destructive">org not approved: hidden from students</Badge>}
          {!row.visible && !row.awaitingApproval && <Badge variant="outline">mentor role off: hidden</Badge>}
          {changedAfterStaff && <Badge variant="outline">owner moved it after you set the host</Badge>}
        </div>
      </td>
      <td className="p-3">
        <form
          className="flex min-w-[320px] flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void run({ action: "staff", host, meetUrl }, "Saved");
          }}
        >
          <Input aria-label={`Host for ${row.name}`} placeholder="Staff host" value={host} maxLength={80} onChange={(e) => setHost(e.target.value)} />
          <Input
            aria-label={`Meet link for ${row.name}`}
            placeholder="https://meet.google.com/abc-defg-hij"
            value={meetUrl}
            inputMode="url"
            onChange={(e) => setMeetUrl(e.target.value)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" type="submit" disabled={busy}>
              {busy ? "Saving" : "Save host and link"}
            </Button>
            <Button size="sm" type="button" variant="outline" onClick={() => setMoving((m) => !m)} aria-expanded={moving}>
              Move session
            </Button>
          </div>
        </form>
        {moving && (
          <form
            className="mt-3 flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void run({ action: "move", date, time, minutes }, "Moved");
            }}
          >
            <label className="text-xs">
              Day
              <select className="mt-1 block h-9 rounded-md border bg-background px-2 text-sm" value={date} onChange={(e) => setDate(e.target.value)}>
                {QA_DATES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              Start
              <select className="mt-1 block h-9 rounded-md border bg-background px-2 text-sm" value={time} onChange={(e) => setTime(e.target.value)}>
                {qaStartTimes(minutes).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              Length
              <select
                className="mt-1 block h-9 rounded-md border bg-background px-2 text-sm"
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value) as QaMinutes)}
              >
                {QA_MINUTES.map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </select>
            </label>
            <Button size="sm" type="submit" disabled={busy}>
              Move
            </Button>
          </form>
        )}
        {message && (
          <p className={`mt-2 text-xs ${message.ok ? "text-muted-foreground" : "text-destructive"}`} role={message.ok ? "status" : "alert"}>
            {message.text}
          </p>
        )}
      </td>
    </tr>
  );
}

/**
 * The staff view of owner Q&A sessions: time order, host and Meet link per
 * session, overlap and visibility warnings, and who still has to pick.
 */
export function OwnerQaTable({ rows, missing }: { rows: OwnerQaAdminRow[]; missing: OwnerQaMissing[] }) {
  const router = useRouter();
  const overlaps = rows.filter((r) => r.overlaps).length;
  const noLink = rows.filter((r) => r.visible && !r.meetUrl).length;
  const noHost = rows.filter((r) => r.visible && !r.host).length;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border p-4 text-sm">
        <p className="text-base font-medium">
          {rows.length} sessions · {noHost} without a host · {noLink} without a Meet link · {missing.length} mentors haven&apos;t picked
        </p>
        <p className="mt-1 text-muted-foreground">
          Each problem owner with the mentor role picks one group Q&amp;A on 6 to 9 Dec (30 or 60 min) before Sat 5 Dec. Make a Google Meet as the host
          (waiting room on), paste it here. The owner page shows it, the student mentors page shows it from 10 minutes before, and the bot posts it in the
          element&apos;s team channels then (09:00 that day: the day&apos;s list). Sessions never overlap: one staff host at a time.{" "}
          <Link className="underline underline-offset-4" href="/admin/hackathon/owners">
            All owners
          </Link>
        </p>
        {overlaps > 0 && (
          <p className="mt-2 font-medium text-destructive" role="alert">
            {overlaps} sessions overlap. Move one of each pair.
          </p>
        )}
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[960px] text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3">When (Bangkok)</th>
              <th className="p-3">Owner</th>
              <th className="p-3">Host and Meet link</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <SessionRow key={`${r.org}|${r.startsAt}|${r.minutes}`} row={r} onSaved={() => router.refresh()} />
            ))}
            {rows.length === 0 && (
              <tr>
                <td className="p-6 text-center text-muted-foreground" colSpan={3}>
                  No sessions yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="rounded-lg border p-4 text-sm">
        <p className="font-medium">Mentor role, no session yet ({missing.length})</p>
        {missing.length === 0 ? (
          <p className="mt-1 text-muted-foreground">Everyone has picked.</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {missing.map((m) => (
              <li key={m.org}>
                {m.name} <span className="text-muted-foreground">· {m.element ?? (m.mentorOnly ? "mentor only" : "no element")} · {m.org}{m.email ? ` · ${m.email}` : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
