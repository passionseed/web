import type { ReactNode } from "react";

import { EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { BOARD_COPY } from "@/lib/elemental/board/copy";
import { mentorTimeLabel } from "@/lib/elemental/core/mentor";
import { buildMentorBrief, noteLines, type BriefStep } from "@/lib/hackathon/elemental/mentor-brief";
import { NOTE_CHANGED, NOTE_TRIED } from "@/lib/hackathon/elemental/owner-feed";
import { TESTER_ZONE, blockIsFilled, type EvidenceBlock, type TeamEvidence } from "@/lib/hackathon/elemental/team-evidence";
import { EVIDENCE_COPY as C } from "@/lib/hackathon/elemental/team-evidence-copy";
import type { BookedTalk } from "@/lib/supabase/elemental-mentor-board";

/**
 * A team's board retold for the mentor it booked, to read top to bottom on a
 * phone: the talk and what the team wants from it, how far the team is, the
 * two columns to talk about, then the rest of the work, folded. No canvas.
 * Server-rendered; folding is plain <details>.
 */

const G = EL_GROUND;
const RULE = `1px solid ${G.rule}`;

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-[14px] uppercase tracking-[0.08em]" style={{ fontFamily: EL_FONT.mono, color: G.fine }}>
      {children}
    </p>
  );
}

/** One note as a card: each filled line with its label above the answer. */
function NoteCard({ text, accent }: { text: string; accent: string }) {
  const lines = noteLines(text);
  if (lines.length === 0) return null;
  return (
    <li className="px-4 py-3" style={{ background: G.cell, borderLeft: `3px solid ${accent}` }}>
      <dl className="space-y-2">
        {lines.map((l, i) => (
          <div key={i}>
            {l.label ? (
              <dt className="text-[14px] leading-[1.4]" style={{ color: G.fine }}>
                {l.label}
              </dt>
            ) : null}
            <dd className="break-words text-[17px] leading-[1.55]" style={{ color: G.text }}>
              {l.value}
            </dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

function Notes({ block, team, accent }: { block: EvidenceBlock; team: TeamEvidence; accent: string }) {
  const testers = block.zone === TESTER_ZONE ? team.testers : [];
  if (!blockIsFilled(block, team.testerCount)) {
    return (
      <p className="mt-2 text-[16px] leading-[1.5]" style={{ color: G.fine }}>
        ทีมยังไม่ได้เขียนช่องนี้
      </p>
    );
  }
  return (
    <>
      <ul className="mt-3 space-y-2">
        {block.notes.map((n, i) => (
          <NoteCard key={i} text={n.text} accent={accent} />
        ))}
        {testers.map((t, i) => (
          <NoteCard key={`t${i}`} text={[t.tried ? `${NOTE_TRIED}: ${t.tried}` : "", t.changed ? `${NOTE_CHANGED}: ${t.changed}` : ""].filter(Boolean).join("\n")} accent={accent} />
        ))}
      </ul>
      {block.more > 0 || block.held > 0 ? (
        <p className="mt-2 text-[14px]" style={{ color: G.fine }}>
          {[block.more > 0 ? C.more(block.more) : null, block.held > 0 ? C.held(block.held) : null].filter(Boolean).join(" · ")}
        </p>
      ) : null}
    </>
  );
}

/** The week's steps as a vertical checklist: done, where the team is now, and what is still ahead. */
function Steps({ steps, next, accent }: { steps: BriefStep[]; next: BriefStep | null; accent: string }) {
  return (
    <ol className="mt-3">
      {steps.map((s, i) => {
        const now = next?.zone === s.zone;
        return (
          <li key={s.zone} className="flex items-center gap-3 py-2" style={{ borderTop: i ? `1px solid ${G.ruleSoft}` : undefined }}>
            <span
              aria-hidden="true"
              className="flex h-7 w-7 flex-none items-center justify-center text-[14px]"
              style={{ fontFamily: EL_FONT.mono, background: s.filled ? accent : "transparent", color: s.filled ? G.actionInk : G.fine, border: s.filled ? undefined : `1px solid ${now ? G.text : G.rule}` }}
            >
              {s.filled ? "✓" : i + 1}
            </span>
            <span className="min-w-0 flex-1 text-[17px] leading-[1.4]" style={{ color: s.filled || now ? G.text : G.fine, fontWeight: now ? 600 : 400 }}>
              {s.title}
            </span>
            <span className="flex-none text-[14px] tabular-nums" style={{ color: now ? G.text : G.fine }}>
              {s.filled ? `${s.count} โน้ต` : now ? "อยู่ตรงนี้" : "ยังไม่เริ่ม"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function MentorTeamBrief({ team, talk, accent }: { team: TeamEvidence; talk: BookedTalk; accent: string }) {
  const brief = buildMentorBrief(team);
  const where = talk.status === "confirmed" ? (talk.room != null ? `Discord Room ${talk.room}` : "ตอบรับแล้ว") : "รอคุณตอบรับ";
  return (
    <article className="mx-auto max-w-[640px]">
      <header>
        <p className="text-[15px]" style={{ fontFamily: EL_FONT.mono, color: accent }}>
          {team.plot}
        </p>
        <h1 className="mt-1 break-words text-[30px] leading-[1.25]" style={{ fontFamily: EL_FONT.display, fontWeight: 300, fontStyle: team.named ? "normal" : "italic" }}>
          {team.label}
        </h1>
        <p className="mt-1 text-[16px] tabular-nums" style={{ color: G.secondary }}>
          {mentorTimeLabel(talk.slot)} · {talk.minutes} นาที · {where}
        </p>
      </header>

      <section className="mt-6 px-4 py-4" style={{ border: `1px solid ${accent}` }}>
        <Eyebrow>เรื่องที่ทีมอยากปรึกษาคุณ</Eyebrow>
        {talk.topic ? (
          <p className="mt-2 whitespace-pre-line break-words text-[19px] leading-[1.55]">{talk.topic}</p>
        ) : (
          <p className="mt-2 text-[17px] leading-[1.55]" style={{ color: G.fine }}>
            ทีมไม่ได้เขียนไว้ตอนจอง ลองเริ่มจากสองช่องด้านล่าง
          </p>
        )}
      </section>

      <section className="mt-8">
        <Eyebrow>ทีมทำถึงไหนแล้ว</Eyebrow>
        <p className="mt-2 text-[20px] leading-[1.4]">
          เขียนแล้ว {brief.done} จาก {brief.steps.length} ขั้น{brief.next ? ` ตอนนี้อยู่ที่ "${brief.next.title}"` : " ครบทุกขั้นแล้ว"}
        </p>
        <p className="mt-1 text-[15px] tabular-nums" style={{ color: G.fine }}>
          {C.lastEdited(team.lastEdited)}
        </p>
        <Steps steps={brief.steps} next={brief.next} accent={accent} />
      </section>

      <section className="mt-8">
        <Eyebrow>สองช่องที่ทีมเตรียมมาคุยกับคุณ</Eyebrow>
        {brief.focus.map((b) => (
          <div key={b.zone} className="mt-4 pt-4" style={{ borderTop: RULE }} data-block={b.zone}>
            <h2 className="text-[22px] leading-[1.3]" style={{ fontWeight: 500 }}>
              {BOARD_COPY.columns[b.zone]?.title ?? b.zone}
            </h2>
            <Notes block={b} team={team} accent={accent} />
          </div>
        ))}
      </section>

      <section className="mt-8">
        <Eyebrow>งานส่วนอื่นของทีม กดเพื่อเปิดอ่าน</Eyebrow>
        <div className="mt-2" style={{ borderBottom: RULE }}>
          {brief.rest.map((b) => {
            const filled = blockIsFilled(b, team.testerCount);
            const count = b.count + (b.zone === TESTER_ZONE ? team.testerCount : 0);
            return (
              <details key={b.zone} className="group" style={{ borderTop: RULE }} data-block={b.zone}>
                <summary className="flex min-h-[56px] cursor-pointer list-none items-center gap-3 py-3 [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1 text-[18px] leading-[1.35]" style={{ color: filled ? G.text : G.fine }}>
                    {BOARD_COPY.columns[b.zone]?.title ?? b.zone}
                  </span>
                  <span className="flex-none text-[14px] tabular-nums" style={{ color: G.fine }}>
                    {filled ? `${count} โน้ต` : "ยังว่าง"}
                  </span>
                  <span className="flex-none text-[18px] transition-transform group-open:rotate-180" style={{ color: G.secondary }} aria-hidden="true">
                    ▾
                  </span>
                </summary>
                <div className="pb-4">
                  <Notes block={b} team={team} accent={accent} />
                </div>
              </details>
            );
          })}
        </div>
        <p className="mt-3 text-[14px] leading-[1.5]" style={{ color: G.fine }}>
          {C.privacy} รีเฟรชหน้านี้เพื่อดูสิ่งที่ทีมเพิ่งแก้
        </p>
      </section>
    </article>
  );
}
