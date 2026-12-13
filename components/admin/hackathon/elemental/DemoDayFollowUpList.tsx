"use client";

import { useMemo, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  FOLLOW_UP_FILTERS,
  discordProfileUrl,
  filterFollowUps,
  followUpTotals,
  gradeLabel,
  type FollowUpFilter,
  type FollowUpStudent,
} from "@/lib/hackathon/elemental/demo-day-followup";

const ELEMENT_LABEL: Record<string, string> = { fire: "Fire", air: "Air", earth: "Earth", water: "Water", aether: "Aether" };

const dash = <span className="text-muted-foreground">—</span>;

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
  const [filter, setFilter] = useState<FollowUpFilter>("mentoring");
  const [openId, setOpenId] = useState<string | null>(null);
  const totals = useMemo(() => followUpTotals(students), [students]);
  const shown = useMemo(() => filterFollowUps(students, filter), [students, filter]);
  const index = shown.findIndex((s) => s.id === openId);
  const open = index >= 0 ? shown[index] : null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile value={totals.mentoring} label="students asked for mentoring" />
        <Tile value={totals.mentoringTeams} label="teams with at least one of them" />
        <Tile value={totals.keepBuilding} label="want to keep building" />
        <Tile value={totals.both} label="ticked both" />
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter students">
        {FOLLOW_UP_FILTERS.map((f) => (
          <Button key={f.key} size="sm" variant={filter === f.key ? "default" : "outline"} aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>
            {f.label} ({filterFollowUps(students, f.key).length})
          </Button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student</TableHead>
              <TableHead>School</TableHead>
              <TableHead>Grade</TableHead>
              <TableHead>Exp. 0–10</TableHead>
              <TableHead>Discord</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Team</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>Keep building</TableHead>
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
                <TableCell>{s.school ?? dash}</TableCell>
                <TableCell>{gradeLabel(s.grade) ?? dash}</TableCell>
                <TableCell className="tabular-nums">{s.experience ?? dash}</TableCell>
                <TableCell>{s.discordUsername ? `@${s.discordUsername}` : dash}</TableCell>
                <TableCell className="whitespace-nowrap tabular-nums">{s.phone ?? dash}</TableCell>
                <TableCell>{s.team?.name ?? s.typedTeam ?? dash}</TableCell>
                <TableCell>{s.team?.project ?? dash}</TableCell>
                <TableCell>{s.wantsContinue ? "✓" : "✗"}</TableCell>
              </TableRow>
            ))}
            {shown.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-sm text-muted-foreground">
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
