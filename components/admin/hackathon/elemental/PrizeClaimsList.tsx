"use client";

import { useState, useTransition } from "react";

import { markPrizeMonitorShipped, type KitAdminResult } from "@/app/admin/hackathon/elemental/kits/actions";
import { Button } from "@/components/ui/button";
import { PRIZE_CLAIM_URL, PRIZE_CREDIT_USD } from "@/lib/hackathon/elemental/airgradient-prizes";
import type { AdminPrizeTeam } from "@/lib/supabase/elemental-prize-claims";

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function CopyLink() {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={async () => {
        await navigator.clipboard.writeText(PRIZE_CLAIM_URL).catch(() => null);
        setCopied(true);
      }}
    >
      {copied ? "Copied" : "Copy claim link"}
    </Button>
  );
}

function Row({ t }: { t: AdminPrizeTeam }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<KitAdminResult | null>(null);
  const c = t.claim;
  const shipped = Boolean(c?.shippedAt);
  return (
    <li className="space-y-3 rounded-md border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="font-medium">
            #{t.rank} {t.teamName ?? "(team not found)"} · {t.project}
          </p>
          <p className="text-sm text-muted-foreground">{t.monitor === "outdoor" ? "Open Air (outdoor)" : "ONE (indoor)"}</p>
        </div>
        <CopyLink />
      </div>

      {!c ? (
        <p className="text-sm text-muted-foreground">No answer yet.</p>
      ) : (
        <div className="space-y-2 text-sm">
          <p>
            <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${c.choice === "monitor" ? "bg-emerald-100 text-emerald-900" : "bg-sky-100 text-sky-900"}`}>
              {c.choice === "monitor" ? "Monitor" : `Credit $${PRIZE_CREDIT_USD}`}
            </span>{" "}
            <span className="text-muted-foreground">answered {when(c.updatedAt)}</span>
          </p>
          {c.choice === "monitor" && c.delivery ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              <dt className="text-muted-foreground">Recipient</dt>
              <dd>{c.delivery.recipientName}</dd>
              <dt className="text-muted-foreground">Phone</dt>
              <dd>{c.delivery.phone}</dd>
              <dt className="text-muted-foreground">Address</dt>
              <dd className="whitespace-pre-wrap">
                {c.delivery.address}
                {"\n"}
                {c.delivery.postalCode}
              </dd>
              {c.delivery.note ? (
                <>
                  <dt className="text-muted-foreground">Note</dt>
                  <dd className="whitespace-pre-wrap">{c.delivery.note}</dd>
                </>
              ) : null}
            </dl>
          ) : null}
          {c.choice === "credit" && c.creditEmail ? (
            <p>
              <span className="text-muted-foreground">Send credit to </span>
              {c.creditEmail}
            </p>
          ) : null}
          {c.choice === "monitor" ? (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={shipped}
                disabled={pending}
                onChange={(e) => {
                  const next = e.target.checked;
                  start(async () => setResult(await markPrizeMonitorShipped(t.teamId, next)));
                }}
              />
              Shipped{c.shippedAt ? ` ${when(c.shippedAt)}` : ""}
            </label>
          ) : null}
        </div>
      )}
      {result && !result.ok ? <p className="text-sm text-destructive">{result.error}</p> : null}
    </li>
  );
}

/** The 5 AirGradient prize teams and their answers. Admin only: delivery details show here and nowhere else. */
export function PrizeClaimsList({ teams }: { teams: AdminPrizeTeam[] }) {
  const answered = teams.filter((t) => t.claim).length;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {answered} of {teams.length} answered. The claim link is the same for every team: the page shows each signed-in member their own team.
      </p>
      <ul className="space-y-3">
        {teams.map((t) => (
          <Row key={t.teamId} t={t} />
        ))}
      </ul>
    </div>
  );
}
