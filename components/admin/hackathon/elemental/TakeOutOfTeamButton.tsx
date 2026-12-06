"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";

import { takeOutOfTeam, type TeamAdminResult } from "@/app/admin/hackathon/elemental/teams/actions";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

const CLOSES = new Date(ELEMENTAL.teamChangeClosesAt).toLocaleString("en-GB", {
  timeZone: "Asia/Bangkok",
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * "Take out of team" with one question first. What happens is said in the
 * pop-up, so nobody presses it expecting a refund or a ban.
 */
export function TakeOutOfTeamButton({
  registrationId,
  teamId,
  name,
  teamName,
  teamChangeOpen,
  size = "sm",
  variant = "outline",
  onDone,
}: {
  registrationId: string;
  teamId: string;
  name: string;
  teamName: string;
  teamChangeOpen: boolean;
  size?: "sm" | "default";
  variant?: "outline" | "destructive" | "ghost";
  onDone?: (result: TeamAdminResult) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const confirm = () =>
    start(async () => {
      setError(null);
      const result = await takeOutOfTeam(registrationId, teamId).catch(() => ({ ok: false as const, error: "Something went wrong. Try again." }));
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setOpen(false);
      onDone?.(result);
    });

  return (
    <>
      <Button
        size={size}
        variant={variant}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        aria-label={`Take ${name} out of ${teamName}`}
      >
        Take out
      </Button>
      <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>
              Take {name} out of {teamName}?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm">
                <p>They stay signed up and keep their seat at the event, now on no team. Money already sent stays; nothing is refunded.</p>
                <p>They lose the team's Discord room and board on the bot's next channel sweep.</p>
                {teamChangeOpen && <p>Until team changes close ({CLOSES}, Bangkok) they could still join back with the team code.</p>}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            {/* Not AlertDialogAction: that closes the pop-up before the answer comes back. */}
            <Button variant="destructive" onClick={confirm} disabled={pending}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Take out of team
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
