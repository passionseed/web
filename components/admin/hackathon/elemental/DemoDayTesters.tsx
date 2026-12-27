"use client";

import { useActionState, useTransition } from "react";

import { createTesterAction, revokeTesterAction, type TesterResult } from "@/app/admin/hackathon/demo-day/actions";

export type AdminTester = { id: string; fullName: string; teamName: string; link: string; hasDiscord: boolean };

/**
 * Test links (Angpao, 2026-12-09): a made-up test student who goes through the real
 * form, parent link, signature and letter. Their answers show below under "Test links"
 * and never count in the totals.
 */
export function DemoDayTesters({ testers }: { testers: AdminTester[] }) {
  const [r, action, pending] = useActionState<TesterResult | null, FormData>(createTesterAction, null);
  const [revoking, start] = useTransition();
  return (
    <section className="space-y-3 rounded-md border p-4">
      <div>
        <h3 className="font-medium">Test links</h3>
        <p className="text-sm text-muted-foreground">
          Open a test link to check the whole process as a student: the form, the parent&apos;s link and signature, and the invitation letter. Add your Discord user id to get the
          letter by DM. Test answers show under &quot;Test links&quot; below and never count.
        </p>
      </div>
      <form action={action} className="grid gap-3 sm:grid-cols-3">
        <label className="block text-sm">
          <span className="font-medium">Test student&apos;s name</span>
          <input name="fullName" defaultValue="นักเรียนทดสอบ" className="mt-1 w-full rounded-md border bg-background p-2 text-sm" />
        </label>
        <label className="block text-sm">
          <span className="font-medium">Team name</span>
          <input name="teamName" defaultValue="ทีมทดสอบ" className="mt-1 w-full rounded-md border bg-background p-2 text-sm" />
        </label>
        <label className="block text-sm">
          <span className="font-medium">Discord user id (optional)</span>
          <input name="discordUserId" inputMode="numeric" className="mt-1 w-full rounded-md border bg-background p-2 font-mono text-sm" />
        </label>
        <div className="sm:col-span-3">
          <button type="submit" disabled={pending} className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-50">
            {pending ? "Making…" : "Make test link"}
          </button>
          {r && <p className={`text-sm ${r.ok ? "text-emerald-600" : "text-destructive"}`}>{r.message}</p>}
        </div>
      </form>
      {testers.map((t) => (
        <div key={t.id} className="space-y-1 border-t pt-3 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span>
              {t.fullName} · {t.teamName} · {t.hasDiscord ? "letter by DM" : "no Discord: letter by download only"}
            </span>
            <button
              type="button"
              disabled={revoking}
              className="text-xs text-destructive underline disabled:opacity-50"
              onClick={() => start(() => revokeTesterAction(t.id))}
            >
              Revoke
            </button>
          </div>
          <input readOnly value={t.link} onFocus={(e) => e.currentTarget.select()} className="w-full rounded-md border bg-background p-2 font-mono text-xs" aria-label={`Test link for ${t.fullName}`} />
        </div>
      ))}
    </section>
  );
}
