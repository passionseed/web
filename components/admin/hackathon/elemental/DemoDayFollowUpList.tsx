"use client";

import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";

import { saveFollowUp } from "@/app/admin/hackathon/elemental/mentoring/actions";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  FOLLOW_UP_FILTERS,
  FOLLOW_UP_NOTE_MAX,
  FOLLOW_UP_STATUSES,
  FOLLOW_UP_STATUS_LABEL,
  countByStatus,
  discordProfileUrl,
  filterFollowUps,
  followUpTotals,
  gradeLabel,
  type FollowUpFilter,
  type FollowUpStatus,
  type FollowUpStudent,
} from "@/lib/hackathon/elemental/demo-day-followup";

const ELEMENT_LABEL: Record<string, string> = { fire: "Fire", air: "Air", earth: "Earth", water: "Water", aether: "Aether" };

const dash = <span className="text-muted-foreground">—</span>;

const STATUS_STYLE: Record<FollowUpStatus, string> = {
  not_contacted: "bg-muted text-muted-foreground",
  interested: "bg-emerald-100 text-emerald-900",
  not_interested: "bg-rose-100 text-rose-900",
  cant_contact: "bg-amber-100 text-amber-900",
};

function StatusBadge({ status }: { status: FollowUpStatus }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[status]}`}>{FOLLOW_UP_STATUS_LABEL[status]}</span>;
}

/** Status and note for one student. Saves on the button, so a half-typed note is never stored. */
function FollowUpEditor({ s }: { s: FollowUpStudent }) {
  const [status, setStatus] = useState<FollowUpStatus>(s.status);
  const [note, setNote] = useState(s.note ?? "");
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  // Another student opened in the same dialog, or fresh data after a save.
  useEffect(() => {
    setStatus(s.status);
    setNote(s.note ?? "");
    setMessage(null);
  }, [s.id, s.status, s.note]);

  const changed = status !== s.status || note.trim() !== (s.note ?? "");
  const save = () =>
    start(async () => {
      const result = await saveFollowUp(s.id, status, note);
      setMessage(result.ok ? { ok: true, text: "Saved" } : { ok: false, text: result.error });
    });

  return (
    <section className="space-y-3 rounded-lg border bg-muted/30 p-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Follow-up</h3>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Follow-up status">
        {FOLLOW_UP_STATUSES.map((key) => (
          <Button key={key} type="button" size="sm" role="radio" aria-checked={status === key} variant={status === key ? "default" : "outline"} disabled={pending} onClick={() => setStatus(key)}>
            {FOLLOW_UP_STATUS_LABEL[key]}
          </Button>
        ))}
      </div>
      <div className="space-y-1">
        <label htmlFor={`note-${s.id}`} className="text-xs text-muted-foreground">
          Note
        </label>
        <Textarea id={`note-${s.id}`} value={note} maxLength={FOLLOW_UP_NOTE_MAX} rows={3} disabled={pending} placeholder="What happened, what was agreed, when to try again" onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="sm" disabled={pending || !changed} onClick={save}>
          {pending ? "Saving…" : "Save"}
        </Button>
        <span role="status" aria-live="polite" className={`text-xs ${message && !message.ok ? "text-destructive" : "text-muted-foreground"}`}>
          {message ? message.text : s.followUpUpdatedAt ? `Last changed ${new Date(s.followUpUpdatedAt).toLocaleString("en-GB", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}, Bangkok` : ""}
        </span>
      </div>
    </section>
  );
}

function askedFor(s: FollowUpStudent): string {
  const asks = [s.wantsMentoring ? "Mentoring" : null, s.wantsShiftHigh ? "SHIFT High" : null, s.wantsContinue ? "Keep building" : null].filter(Boolean);
  return asks.length > 0 ? asks.join(" · ") : "—";
}

function Tile({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-3 gap-y-0.5 sm:grid-cols-[11rem_1fr]">
      <dt className="text-xs text-muted-foreground sm:pt-0.5">{label}</dt>
      <dd className="min-w-0 whitespace-pre-wrap break-words text-sm">{children}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      <dl className="space-y-1.5">{children}</dl>
    </section>
  );
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
      {children}
    </a>
  );
}

function StudentDetails({ s }: { s: FollowUpStudent }) {
  const team = s.team;
  const profile = discordProfileUrl(s.discordUserId);
  return (
    <div className="space-y-5">
      <FollowUpEditor s={s} />
      {!s.matched && <p className="rounded-md border border-dashed p-2 text-xs text-muted-foreground">Not matched to a registration. The name is as typed on the form.</p>}
      <Section title="About the student">
        <Row label="School">{s.school ?? dash}</Row>
        <Row label="Grade · age">
          {gradeLabel(s.grade) ?? dash} · {s.age ?? dash}
        </Row>
        <Row label="Province">{s.province ?? dash}</Row>
        <Row label="Faculty they wrote">{s.faculty ?? dash}</Row>
        <Row label="Experience (self-rated 0–10)">{s.experience ?? dash}</Row>
        <Row label="Phone on registration">{s.phone ? <a href={`tel:${s.phone}`} className="underline underline-offset-4">{s.phone}</a> : dash}</Row>
        <Row label="Discord">
          {s.discordUsername ? <span className="font-medium">@{s.discordUsername}</span> : dash}
          {profile && (
            <>
              {" · "}
              <ExternalLink href={profile}>open Discord profile</ExternalLink>
            </>
          )}
        </Row>
        <Row label="Contact they left">{s.contact ?? dash}</Row>
      </Section>
      <Section title="Team and project">
        <Row label="Team">
          {team ? (
            <>
              {team.name}
              {team.element ? ` · ${ELEMENT_LABEL[team.element] ?? team.element}` : ""} · {team.members} students
              {team.finalist ? " · judged as a finalist" : ""}
            </>
          ) : (
            <>
              {s.typedTeam ?? dash} <span className="text-muted-foreground">(typed in, not matched to a team)</span>
            </>
          )}
        </Row>
        <Row label="Project handed in">{team?.project ?? dash}</Row>
        <Row label="Problem">{team?.problem ?? dash}</Row>
        <Row label="Hand-in">
          {team?.videoUrl ? <ExternalLink href={team.videoUrl}>watch video</ExternalLink> : "no video"}
          {" · "}
          {team?.prototypeUrl ? <ExternalLink href={team.prototypeUrl}>prototype link</ExternalLink> : "no prototype link"}
          {" · "}
          {team?.inGallery ? "in the public gallery" : "not in the public gallery"}
        </Row>
        <Row label="Final judge scores (1–10, mean)">
          {team?.scores ? (
            <>
              works {team.scores.works} · evidence {team.scores.evidence} · problem {team.scores.problem} · pitch {team.scores.pitch}{" "}
              <span className="text-muted-foreground">({team.scores.judges} judges)</span>
            </>
          ) : (
            <span className="text-muted-foreground">not scored by final judges</span>
          )}
        </Row>
      </Section>
      <Section title="Their Demo Day form">
        <Row label="Ticks">
          mentoring {s.wantsMentoring ? "✓" : "✗"} · keep building {s.wantsContinue ? "✓" : "✗"}
        </Row>
        <Row label="SHIFT High form">{s.wantsShiftHigh ? <>signed up{s.shiftHighReason ? `: ${s.shiftHighReason}` : ""}</> : "not signed up"}</Row>
        <Row label="Ratings">
          Demo Day {s.ratingDay ?? "—"}/5 · whole hackathon {s.ratingHackathon ?? "—"}/5 · would bring others {s.nps ?? "—"}/10
        </Row>
        <Row label="Voted for">
          favourite: {s.votedPopular ?? "—"} · most want to talk to: {s.votedTalk ?? "—"}
        </Row>
        {s.liked && <Row label="Liked">{s.liked}</Row>}
        {s.improve && <Row label="Improve">{s.improve}</Row>}
        {s.other && <Row label="Other">{s.other}</Row>}
      </Section>
    </div>
  );
}

/** Staff list of Demo Day follow-ups. A row opens that student's details in a dialog. */
export function DemoDayFollowUpList({ students }: { students: FollowUpStudent[] }) {
  const [filter, setFilter] = useState<FollowUpFilter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const totals = useMemo(() => followUpTotals(students), [students]);
  const shown = useMemo(() => filterFollowUps(students, filter), [students, filter]);
  const statusCounts = useMemo(() => countByStatus(shown), [shown]);
  const index = shown.findIndex((s) => s.id === openId);
  const open = index >= 0 ? shown[index] : null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile value={totals.mentoring} label="students asked for mentoring" />
        <Tile value={totals.mentoringTeams} label="teams with at least one of them" />
        <Tile value={totals.keepBuilding} label="want to keep building" />
        <Tile value={totals.shiftHigh} label="signed up for SHIFT High" />
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter students">
        {FOLLOW_UP_FILTERS.map((f) => (
          <Button key={f.key} size="sm" variant={filter === f.key ? "default" : "outline"} aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>
            {f.label} ({filterFollowUps(students, f.key).length})
          </Button>
        ))}
      </div>

      <p className="text-sm text-muted-foreground">
        {FOLLOW_UP_STATUSES.map((key) => `${FOLLOW_UP_STATUS_LABEL[key]} ${statusCounts[key]}`).join(" · ")}
      </p>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Note</TableHead>
              <TableHead>School</TableHead>
              <TableHead>Grade</TableHead>
              <TableHead>Exp. 0–10</TableHead>
              <TableHead>Discord</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Team</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>Asked for</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((s) => (
              <TableRow key={s.id} className="cursor-pointer" onClick={() => setOpenId(s.id)}>
                <TableCell>
                  <button type="button" className="text-left font-medium underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none" onClick={() => setOpenId(s.id)}>
                    {s.name || "(no name)"}
                  </button>
                  {s.nickname && <span className="text-muted-foreground"> ({s.nickname})</span>}
                </TableCell>
                <TableCell>
                  <StatusBadge status={s.status} />
                </TableCell>
                <TableCell className="max-w-[16rem] truncate text-muted-foreground" title={s.note ?? undefined}>
                  {s.note ?? dash}
                </TableCell>
                <TableCell>{s.school ?? dash}</TableCell>
                <TableCell>{gradeLabel(s.grade) ?? dash}</TableCell>
                <TableCell className="tabular-nums">{s.experience ?? dash}</TableCell>
                <TableCell>{s.discordUsername ? `@${s.discordUsername}` : dash}</TableCell>
                <TableCell className="whitespace-nowrap tabular-nums">{s.phone ?? dash}</TableCell>
                <TableCell>{s.team?.name ?? s.typedTeam ?? dash}</TableCell>
                <TableCell>{s.team?.project ?? dash}</TableCell>
                <TableCell className="whitespace-nowrap">{askedFor(s)}</TableCell>
              </TableRow>
            ))}
            {shown.length === 0 && (
              <TableRow>
                <TableCell colSpan={11} className="text-center text-sm text-muted-foreground">
                  Nobody in this group.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpenId(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {open.name || "(no name)"}
                  {open.nickname ? ` (${open.nickname})` : ""}
                </DialogTitle>
                <DialogDescription>
                  {open.team?.name ?? open.typedTeam ?? "No team"} · student {index + 1} of {shown.length}
                </DialogDescription>
              </DialogHeader>
              <StudentDetails s={open} />
              <DialogFooter className="gap-2 sm:justify-between">
                <Button variant="outline" size="sm" disabled={index <= 0} onClick={() => setOpenId(shown[index - 1].id)}>
                  ← Previous
                </Button>
                <Button variant="outline" size="sm" disabled={index >= shown.length - 1} onClick={() => setOpenId(shown[index + 1].id)}>
                  Next →
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
