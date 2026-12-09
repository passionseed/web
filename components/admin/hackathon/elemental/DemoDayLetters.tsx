"use client";

import { useActionState } from "react";

import { saveLetterSettingsAction, uploadLetterAssetAction, type LetterSettingsResult } from "@/app/admin/hackathon/demo-day/actions";
import { lettersReady, type LetterSettings } from "@/lib/hackathon/elemental/demo-day-letter";

export type AdminLetterStatus = "waiting_signature" | "waiting_bot" | "sent" | "dm_closed" | "no_discord" | "failed";
export type AdminLetter = { memberId: string; number: number; studentName: string; school: string; teamName: string; status: AdminLetterStatus };

const STATUS: Record<AdminLetterStatus, string> = {
  waiting_signature: "Waiting for signature",
  waiting_bot: "Queued for Discord",
  sent: "Sent on Discord",
  dm_closed: "DMs closed: send by hand",
  no_discord: "No Discord: send by hand",
  failed: "Send failed: retrying",
};

function Note({ r }: { r: LetterSettingsResult | null }) {
  return r ? <p className={`text-sm ${r.ok ? "text-emerald-600" : "text-destructive"}`}>{r.message}</p> : null;
}

function Upload({ kind, has }: { kind: "signature" | "stamp"; has: boolean }) {
  const [r, action, pending] = useActionState<LetterSettingsResult | null, FormData>(uploadLetterAssetAction, null);
  return (
    <form action={action} className="space-y-1">
      <input type="hidden" name="kind" value={kind} />
      <label className="block text-sm font-medium">
        {kind === "signature" ? "Signer's signature" : "Stamp (optional)"} {has ? "· uploaded" : "· not uploaded"}
        <input type="file" name="file" accept="image/png,image/jpeg" className="mt-1 block text-sm" />
      </label>
      <button type="submit" disabled={pending} className="rounded-md border px-3 py-1 text-sm disabled:opacity-50">
        {pending ? "Uploading…" : "Upload"}
      </button>
      <Note r={r} />
    </form>
  );
}

/** Demo Day invitation letters for staff (Angpao, 2026-12-09): who signs, the signature, and every letter to download and send by hand if needed. */
export function DemoDayLetters({ settings, letters }: { settings: LetterSettings; letters: AdminLetter[] }) {
  const [r, action, pending] = useActionState<LetterSettingsResult | null, FormData>(saveLetterSettingsAction, null);
  const ready = lettersReady(settings);
  const field = (name: keyof LetterSettings, label: string, value: string, wide = false) => (
    <label className={`block text-sm ${wide ? "sm:col-span-2" : ""}`}>
      <span className="font-medium">{label}</span>
      {wide ? (
        <textarea name={name} defaultValue={value} rows={2} className="mt-1 w-full rounded-md border bg-background p-2 text-sm" />
      ) : (
        <input name={name} defaultValue={value} className="mt-1 w-full rounded-md border bg-background p-2 text-sm" />
      )}
    </label>
  );
  return (
    <section className="space-y-4 rounded-md border p-4">
      <div>
        <h3 className="font-medium">Invitation letters (หนังสือเชิญ)</h3>
        <p className={`text-sm ${ready ? "text-emerald-600" : "text-amber-600"}`}>
          {ready
            ? "Ready: the bot DMs each student their signed letter, and students can download it."
            : "Letters are held until the signer's name and signature are set: the bot sends nothing yet. Staff can still download any letter."}
        </p>
      </div>
      <form action={action} className="grid gap-3 sm:grid-cols-2">
        {field("signerName", "Signer's name (as printed under the signature)", settings.signerName)}
        {field("signerTitle", "Signer's title", settings.signerTitle)}
        {field("orgName", "Organisation", settings.orgName)}
        {field("contact", "Contact on the letter", settings.contact)}
        {field("orgAddress", "Organisation address (top right)", settings.orgAddress, true)}
        <div className="sm:col-span-2">
          <button type="submit" disabled={pending} className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-50">
            {pending ? "Saving…" : "Save letter details"}
          </button>
          <Note r={r} />
        </div>
      </form>
      <div className="grid gap-4 sm:grid-cols-2">
        <Upload kind="signature" has={settings.hasSignature} />
        <Upload kind="stamp" has={settings.hasStamp} />
      </div>
      {letters.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="py-1 pr-2">No.</th>
                <th className="py-1 pr-2">Student</th>
                <th className="py-1 pr-2">School</th>
                <th className="py-1 pr-2">Team</th>
                <th className="py-1 pr-2">Discord</th>
                <th className="py-1 pr-2" />
              </tr>
            </thead>
            <tbody>
              {letters.map((l) => (
                <tr key={l.memberId} className="border-t">
                  <td className="py-1 pr-2 font-mono">{`PS-ELM ${String(l.number).padStart(3, "0")}`}</td>
                  <td className="py-1 pr-2">{l.studentName}</td>
                  <td className="py-1 pr-2">{l.school}</td>
                  <td className="py-1 pr-2">{l.teamName}</td>
                  <td className="py-1 pr-2">{STATUS[l.status]}</td>
                  <td className="py-1 pr-2">
                    <a className="underline" href={`/api/admin/hackathon/demo-day/letter/${l.memberId}`}>
                      Download PDF
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
