import { Badge } from "@/components/ui/badge";
import { formatBangkokDateTime } from "@/lib/admin/queue-tools/format";
import { STORY_PROOF_MIN_VIEWS } from "@/lib/hackathon/elemental/story-proof";
import type { AdminStoryProof } from "@/lib/supabase/hackathon-story-proofs";

import { StoryProofActions } from "./StoryProofActions";

const ORDER: Record<AdminStoryProof["status"], number> = { pending: 0, unlocked: 1, revoked: 2 };

/** Waiting first (oldest first, so nobody waits longest), then approved and revoked, newest first. */
export function sortProofsForReview(proofs: readonly AdminStoryProof[]): AdminStoryProof[] {
  return [...proofs].sort((a, b) => {
    if (a.status !== b.status) return ORDER[a.status] - ORDER[b.status];
    const at = (p: AdminStoryProof) => new Date(p.uploadedAt).getTime();
    return a.status === "pending" ? at(a) - at(b) : at(b) - at(a);
  });
}

/**
 * Instagram Story proofs, checked by staff (Big, 2026-12-01: never trusted on
 * upload). Approve one that shows the poster with STORY_PROOF_MIN_VIEWS+
 * views: every team-name style unlocks for the team. Reject one that doesn't
 * (or that shows other students' names); rejecting or revoking deletes the
 * screenshot straight away. Thumbnails are signed URLs that stop working
 * after a few minutes: refresh to see them again. Every remaining proof is
 * deleted after Demo Day (scripts/delete-story-proofs.mjs).
 */
export function StoryProofsPanel({ proofs, names }: { proofs: AdminStoryProof[]; names: Map<string, string> }) {
  if (proofs.length === 0) return null;
  const count = (s: AdminStoryProof["status"]) => proofs.filter((p) => p.status === s).length;
  const reviewable = proofs.every((p) => p.reviewable);
  return (
    <section className="space-y-2">
      <h2 className="text-base font-semibold">Story proofs</h2>
      <p className="text-xs text-muted-foreground">
        {count("pending")} waiting for a check, {count("unlocked")} approved, {count("revoked")} rejected or revoked. Approve a screenshot that shows
        the poster with {STORY_PROOF_MIN_VIEWS}+ views: every name style unlocks for the team. Reject anything else, or one that shows other
        students&apos; names. Rejecting deletes the screenshot.
      </p>
      {!reviewable && (
        <p className="text-xs text-destructive">Approving needs migration 20261201232000 applied. Until then nothing unlocks.</p>
      )}
      <ul className="space-y-2">
        {sortProofsForReview(proofs).map((p) => (
          <li key={p.id} className="flex flex-wrap items-start gap-3 rounded-lg border p-3 text-sm">
            {p.imageUrl ? (
              <a href={p.imageUrl} target="_blank" rel="noopener noreferrer" title="Open the full screenshot">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.imageUrl} alt="Instagram Story screenshot" className="h-32 w-20 rounded-md border object-cover" />
              </a>
            ) : (
              <span className="flex h-32 w-20 items-center justify-center rounded-md border text-center text-xs text-muted-foreground">
                {p.revokedAt ? "deleted" : "no image"}
              </span>
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p>
                <span className="font-medium">{names.get(p.registrationId) ?? "?"}</span>{" "}
                <span className="text-muted-foreground">code {p.code.toUpperCase()}</span>
              </p>
              <p className="text-muted-foreground">uploaded {formatBangkokDateTime(p.uploadedAt, { year: false })}</p>
              {p.status === "revoked" ? (
                <Badge variant="outline">{p.revokedAt ? `revoked ${formatBangkokDateTime(p.revokedAt, { year: false })}` : "revoked"}</Badge>
              ) : p.status === "unlocked" ? (
                <Badge variant="secondary">
                  approved{p.approvedAt ? ` ${formatBangkokDateTime(p.approvedAt, { year: false })}` : ""}: all styles unlocked
                </Badge>
              ) : (
                <Badge>waiting for a check</Badge>
              )}
            </div>
            {p.status !== "revoked" && <StoryProofActions id={p.id} uploadedAt={p.uploadedAt} status={p.status} reviewable={p.reviewable} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
