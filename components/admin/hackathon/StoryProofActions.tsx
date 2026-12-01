"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { STORY_PROOF_MIN_VIEWS } from "@/lib/hackathon/elemental/story-proof";

type Action = "approve" | "revoke";

const FAILED: Record<string, string> = {
  changed: "The student just uploaded a new screenshot. Refresh and check that one.",
  revoked: "This proof was rejected a moment ago. Refresh.",
};

/**
 * What staff do with an Instagram Story proof. Pending: Approve (every
 * team-name style unlocks for the team) or Reject. Approved: Revoke. Reject
 * and Revoke delete the screenshot. Each sends the upload time staff saw, so
 * a screenshot uploaded since is never approved or deleted unseen.
 */
export function StoryProofActions({ id, uploadedAt, status, reviewable }: { id: string; uploadedAt: string; status: "pending" | "unlocked"; reviewable: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<Action | null>(null);

  const send = async (action: Action) => {
    if (action === "revoke") {
      const what = status === "pending" ? "Reject" : "Revoke";
      const after = status === "pending" ? "Nothing unlocks." : "The team's styles go back to what its devices unlock.";
      if (!window.confirm(`${what} this proof? The screenshot is deleted now. ${after} The student can upload a new screenshot.`)) return;
    }
    setBusy(action);
    try {
      const res = await fetch(`/api/admin/hackathon/story-proofs/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, uploadedAt }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(
          res.status === 404
            ? "This proof is gone. Refresh."
            : (FAILED[data.error ?? ""] ?? (action === "approve" ? "Could not approve. Nothing changed; try again." : "Could not delete the screenshot. Nothing changed; try again.")),
        );
      }
      toast.success(action === "approve" ? "Approved: the team's styles are unlocked." : "Done: the screenshot is deleted.");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save. Try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {status === "pending" && (
        <Button
          size="sm"
          disabled={busy !== null || !reviewable}
          onClick={() => send("approve")}
          title={reviewable ? `The screenshot shows the poster with ${STORY_PROOF_MIN_VIEWS}+ views` : "Apply migration 20261201232000 first"}
        >
          {busy === "approve" && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
          Approve
        </Button>
      )}
      <Button size="sm" variant="destructive" disabled={busy !== null} onClick={() => send("revoke")}>
        {busy === "revoke" && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
        {status === "pending" ? "Reject" : "Revoke"}
      </Button>
    </div>
  );
}
