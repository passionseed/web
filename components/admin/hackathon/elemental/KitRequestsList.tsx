"use client";

import { useState, useTransition } from "react";

import {
  decideKitRequest,
  lendKit,
  markKitReturned,
  markKitWinner,
  reopenKitRequest,
  type KitAdminResult,
} from "@/app/admin/hackathon/elemental/kits/actions";
import { Button } from "@/components/ui/button";
import { KIT_UNITS } from "@/lib/hackathon/elemental/airgradient-kits";
import type { AdminKitRequest } from "@/lib/supabase/elemental-kit-requests";

const STATUS_STYLE: Record<AdminKitRequest["status"], string> = {
  pending: "bg-amber-100 text-amber-900",
  approved: "bg-emerald-100 text-emerald-900",
  declined: "bg-muted text-muted-foreground",
};

function Answer({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap text-sm">{text}</dd>
    </div>
  );
}

function CopyText({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-2 rounded-md border border-dashed p-3">
      <p className="text-xs text-muted-foreground">Could not post to the team room. Copy this into their Discord room:</p>
      <pre className="whitespace-pre-wrap text-xs">{text}</pre>
      <Button
        size="sm"
        variant="outline"
        onClick={async () => {
          await navigator.clipboard.writeText(text).catch(() => null);
          setCopied(true);
        }}
      >
        {copied ? "Copied" : "Copy message"}
      </Button>
    </div>
  );
}

function RequestCard({ r, takenUnits }: { r: AdminKitRequest; takenUnits: Set<string> }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<KitAdminResult | null>(null);
  const run = (fn: () => Promise<KitAdminResult>) =>
    start(async () => {
      setResult(await fn());
    });
  const units = KIT_UNITS.filter((u) => u.type === r.kitType);

  return (
    <article className="space-y-4 rounded-lg border bg-card p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-base font-medium">{r.teamName ?? "(no team name)"}</h3>
          <p className="text-xs text-muted-foreground">
            {r.element} · {r.kitType === "outdoor" ? "Open Air (outdoor)" : "ONE (indoor)"} · sent {new Date(r.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Bangkok" })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[r.status]}`}>{r.status}</span>
          {r.boardUrl ? (
            <Button asChild size="sm" variant="outline">
              <a href={r.boardUrl} target="_blank" rel="noopener noreferrer">
                Open whiteboard
              </a>
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">no board</span>
          )}
        </div>
      </header>

      <dl className="grid gap-3 md:grid-cols-3">
        <Answer label="Why: the problem and the real person" text={r.why} />
        <Answer label="How: what and where they measure" text={r.how} />
        <Answer label="Data in the prototype" text={r.data} />
      </dl>

      <div className="rounded-md bg-muted/50 p-3 text-sm">
        <p className="text-xs font-medium text-muted-foreground">Ship to (admin only, delete after return)</p>
        {r.shipping ? (
          <div className="mt-1 whitespace-pre-wrap">
            {r.shipping.recipientName} · {r.shipping.phone}
            {"\n"}
            {r.shipping.address}
          </div>
        ) : (
          <p className="mt-1 text-muted-foreground">No address on file.</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {r.status === "pending" ? (
          <>
            <Button size="sm" disabled={pending} onClick={() => run(() => decideKitRequest(r.id, "approved"))}>
              Approve
            </Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => decideKitRequest(r.id, "declined"))}>
              Decline
            </Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => reopenKitRequest(r.id))}>
            Back to pending
          </Button>
        )}
        {r.discordNotifiedAt && <span className="text-xs text-muted-foreground">Team room told</span>}
      </div>

      {r.status === "approved" && (
        <div className="flex flex-wrap items-center gap-3 border-t pt-3 text-sm">
          <label className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Kit lent</span>
            <select
              className="h-8 rounded-md border bg-background px-2 text-sm"
              value={r.kitUnit ?? ""}
              disabled={pending}
              onChange={(e) => run(() => lendKit(r.id, e.target.value || null))}
            >
              <option value="">Not lent yet</option>
              {units.map((u) => (
                <option key={u.id} value={u.id} disabled={takenUnits.has(u.id) && r.kitUnit !== u.id}>
                  {u.label}
                  {takenUnits.has(u.id) && r.kitUnit !== u.id ? " (lent)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={Boolean(r.returnedAt)} disabled={pending || !r.kitUnit} onChange={(e) => run(() => markKitReturned(r.id, e.target.checked))} />
            Returned
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={r.winner} disabled={pending} onChange={(e) => run(() => markKitWinner(r.id, e.target.checked))} />
            Winner (keeps the kit)
          </label>
        </div>
      )}

      {result && !result.ok && <p className="text-sm text-destructive">{result.error}</p>}
      {result && result.ok && result.message && !result.posted && <CopyText text={result.message} />}
      {result && result.ok && result.posted && <p className="text-xs text-emerald-700">Posted to the team room.</p>}
    </article>
  );
}

export function KitRequestsList({ requests }: { requests: AdminKitRequest[] }) {
  const takenUnits = new Set(requests.map((r) => r.kitUnit).filter((u): u is string => Boolean(u)));
  const lent = requests.filter((r) => r.kitUnit);
  return (
    <div className="space-y-4">
      <section className="rounded-lg border p-4">
        <h3 className="text-sm font-medium">Kits</h3>
        <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-5">
          {KIT_UNITS.map((u) => {
            const holder = lent.find((r) => r.kitUnit === u.id);
            return (
              <li key={u.id} className="rounded border px-2 py-1">
                <span className="font-medium">{u.label}</span>
                <span className="block text-xs text-muted-foreground">
                  {holder ? `${holder.teamName ?? "team"}${holder.returnedAt ? " · returned" : ""}${holder.winner ? " · winner" : ""}` : "in stock"}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">
          {requests.length} requests · {requests.filter((r) => r.status === "approved").length} approved · {lent.length} lent · {requests.filter((r) => r.returnedAt).length} returned
        </p>
      </section>
      {requests.length === 0 ? (
        <p className="text-sm text-muted-foreground">No requests yet.</p>
      ) : (
        requests.map((r) => <RequestCard key={r.id} r={r} takenUnits={takenUnits} />)
      )}
    </div>
  );
}
