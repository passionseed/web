import { Badge } from "@/components/ui/badge";
import { linkSource } from "@/lib/hackathon/elemental/share";
import { storyShareLinks } from "@/lib/hackathon/elemental/share-rules";
import { STORY_PROOF_MIN_VIEWS } from "@/lib/hackathon/elemental/story-proof";
import type { AdminShareLink } from "@/lib/supabase/hackathon-share-links";
import type { AdminStoryProof } from "@/lib/supabase/hackathon-story-proofs";

import { ShareCopyTeacherLink } from "./ShareTeacherTools";

/**
 * Elemental share links, students and teachers, with what they brought in:
 * devices and paid sign-ups, both counted up to sign-up close. A plain
 * tracking list: sharing earns no seats (Big, 2026-11-27). The list shows
 * only Story shares, links with a live Instagram Story proof of
 * STORY_PROOF_MIN_VIEWS+ views (Big, 2026-11-30; storyShareLinks), and says
 * how many it hides. Staff only: teachers' names and contacts show here and
 * nowhere public.
 */

export type ShareSummary = { links: number; students: number; teachers: number; devices: number; paid: number };

export function shareSummary(links: AdminShareLink[]): ShareSummary {
  const teachers = links.filter((l) => l.kind === "teacher").length;
  return {
    links: links.length,
    students: links.length - teachers,
    teachers,
    devices: links.reduce((n, l) => n + l.devices, 0),
    paid: links.reduce((n, l) => n + l.paid, 0),
  };
}

function LinkRow({ l, proof }: { l: AdminShareLink; proof: AdminStoryProof }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border p-3 text-sm">
      <Badge variant={l.kind === "teacher" ? "secondary" : "outline"}>{l.kind}</Badge>
      <span className="font-medium">
        {l.schoolName}
        {l.province && `, ${l.province}`}
      </span>
      {l.schoolKey.startsWith("custom:") && <span className="text-muted-foreground">(typed, not on the list)</span>}
      <span className="text-muted-foreground">src: {linkSource(l.kind, l.code)}</span>
      <span className="tabular-nums">
        {l.devices} devices · {l.paid} paid
      </span>
      <Badge variant="secondary">Story {STORY_PROOF_MIN_VIEWS}+ views</Badge>
      {proof.imageUrl && (
        <a href={proof.imageUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2" title="Open the full screenshot">
          proof
        </a>
      )}
      {l.registrationStatus === "cancelled" && <Badge variant="outline">sign-up cancelled</Badge>}
      {l.kind === "teacher" && (
        <span className="flex w-full flex-wrap items-center gap-2 text-muted-foreground">
          {[l.teacherName, l.teacherContact, l.teacherPhone].filter(Boolean).join(" · ")}
          {l.token && <ShareCopyTeacherLink token={l.token} />}
        </span>
      )}
    </li>
  );
}

export function ShareLinksPanel({ links, proofs }: { links: AdminShareLink[]; proofs: AdminStoryProof[] }) {
  if (links.length === 0) return null;
  const { shown, hidden } = storyShareLinks(links, proofs);
  return (
    <section className="space-y-2">
      <h2 className="text-base font-semibold">Share links</h2>
      {hidden > 0 && <p className="text-sm">ซ่อน {hidden} ลิงก์ที่ยังไม่มี Story</p>}
      <p className="text-xs text-muted-foreground">
        Only Story shares: links whose student has a live Story proof ({STORY_PROOF_MIN_VIEWS}+ views, see Story proofs above). Most devices
        first. Devices and paid sign-ups count up to sign-up close; paid by slip time.
      </p>
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">No Story shares yet.</p>
      ) : (
        <ul className="space-y-2">
          {shown.map(({ proof, ...l }) => (
            <LinkRow key={l.id} l={l} proof={proof} />
          ))}
        </ul>
      )}
    </section>
  );
}
