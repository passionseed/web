"use client";

import { useState } from "react";
import { Flag, Loader2 } from "lucide-react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { REPORT_NOTE_MAX, REPORT_REASONS, REPORT_REASON_TH, type ReportReason } from "@/lib/hackathon/elemental/member-report";

import styles from "./team-invite.module.css";

// [TH-REVIEW] DRAFT copy (Big, 2026-12-06: "make a report team member on the web").
export const REPORT_COPY = {
  open: "มีปัญหากับเพื่อนในทีม? แจ้งทีมงาน",
  title: "แจ้งทีมงานเรื่องเพื่อนในทีม",
  intro: "ทีมงานจะดูเรื่องนี้และตัดสินใจเอง เพื่อนในทีมไม่เห็นว่าใครแจ้ง",
  who: "เรื่องของใคร",
  what: "เกิดอะไรขึ้น",
  note: "เล่าเพิ่ม (ไม่ใส่ก็ได้)",
  notePlaceholder: "เล่าสั้นๆ ว่าเกิดอะไรขึ้น ไม่ต้องใส่เบอร์โทรหรือข้อมูลส่วนตัว",
  urgent: `ถ้ามีเรื่องไม่ปลอดภัยหรือด่วน ทักไลน์ทีมงาน ${SHIFT_PAYMENT.lineId} ได้ทันที`,
  send: "ส่งให้ทีมงาน",
  cancel: "ยกเลิก",
  sent: "ส่งให้ทีมงานแล้ว ทีมงานจะดูเรื่องนี้",
  already: "เคยแจ้งเรื่องของเพื่อนคนนี้แล้ว ทีมงานกำลังดูอยู่",
  demoSent: "ส่งแล้ว (เดโม ไม่ได้บันทึก)",
  pickWho: "เลือกเพื่อนที่จะแจ้งก่อน",
  pickWhat: "เลือกว่าเกิดอะไรขึ้นก่อน",
} as const;

const ERRORS: Record<string, string> = {
  teammate_not_found: "รายชื่อในทีมเปลี่ยนไปแล้ว รีเฟรชหน้านี้แล้วลองใหม่",
  not_in_team: "หน้านี้ไม่ได้อยู่ในทีมแล้ว รีเฟรชหน้านี้",
  too_many: "วันนี้แจ้งหลายครั้งแล้ว ทีมงานกำลังดูอยู่",
  note_too_long: `เล่าได้ไม่เกิน ${REPORT_NOTE_MAX} ตัวอักษร`,
  not_set_up: `ตอนนี้ยังส่งทางนี้ไม่ได้ ทักไลน์ทีมงาน ${SHIFT_PAYMENT.lineId} แทน`,
};
const FAILED = "ส่งไม่สำเร็จ ลองใหม่อีกครั้ง";

/** One place on the team card. `you`: this page's own place, never offered. */
export type ReportRosterEntry = { name: string; you?: boolean };

/**
 * A quiet link under the team, then a short form: which teammate, what
 * happened, an optional note. It goes to staff (the admin page and a ping in
 * the staff Discord channel); it never takes anyone out by itself. Each
 * teammate is sent as their place on the card plus the name shown, so no
 * one else's id reaches this page (lib/hackathon/elemental/member-report.ts).
 */
export function ReportTeammate({ token, roster, demo }: { token: string; roster: readonly ReportRosterEntry[]; demo?: boolean }) {
  const teammates = roster.map((m, index) => ({ ...m, index })).filter((m) => !m.you);
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState<number | null>(null);
  const [what, setWhat] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  if (!teammates.length) return null;

  const reset = () => {
    setWho(null);
    setWhat(null);
    setNote("");
    setError(null);
  };

  const send = async () => {
    const picked = teammates.find((m) => m.index === who);
    if (!picked) return setError(REPORT_COPY.pickWho);
    if (!what) return setError(REPORT_COPY.pickWhat);
    setBusy(true);
    setError(null);
    if (demo) {
      setBusy(false);
      setOpen(false);
      reset();
      return setDone(REPORT_COPY.demoSent);
    }
    try {
      const res = await fetch(`/api/hackathon/elemental/${token}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ index: picked.index, name: picked.name, reason: what, note: note.trim() || undefined }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; already?: boolean };
      if (!res.ok) {
        setError(ERRORS[json.error ?? ""] ?? FAILED);
        return;
      }
      setOpen(false);
      reset();
      setDone(json.already ? REPORT_COPY.already : REPORT_COPY.sent);
    } catch {
      setError(FAILED);
    } finally {
      setBusy(false);
    }
  };

  const noteLength = [...note].length;

  return (
    <div className="border-t pt-4 text-sm" style={{ borderColor: "rgba(29,33,31,0.12)" }}>
      {done ? (
        <p role="status" style={{ color: EL.inkSoft }}>
          {done}
        </p>
      ) : (
        <button
          type="button"
          onClick={() => {
            reset();
            setOpen(true);
          }}
          className={`${styles.removeLink} inline-flex min-h-11 items-center gap-2 underline underline-offset-4`}
        >
          <Flag aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
          {REPORT_COPY.open}
        </button>
      )}

      <AlertDialog
        open={open}
        onOpenChange={(next) => {
          if (!next && !busy) setOpen(false);
        }}
      >
        <AlertDialogContent className="max-h-[90dvh] max-w-md overflow-y-auto rounded-2xl border-0" style={{ backgroundColor: EL.cream, color: EL.ink }}>
          <AlertDialogHeader>
            <AlertDialogTitle style={{ fontFamily: EL_FONT.display, fontWeight: 300 }} className="text-2xl">
              {REPORT_COPY.title}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm" style={{ color: EL.inkSoft }}>
              {REPORT_COPY.intro}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-5 text-sm">
            <fieldset className="space-y-2">
              <legend className="mb-2 font-semibold">{REPORT_COPY.who}</legend>
              <div className="flex flex-wrap gap-2">
                {teammates.map((m) => (
                  <Choice key={m.index} name="report-who" checked={who === m.index} onChange={() => setWho(m.index)} label={m.name} />
                ))}
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="mb-2 font-semibold">{REPORT_COPY.what}</legend>
              <div className="flex flex-col gap-2">
                {REPORT_REASONS.map((r) => (
                  <Choice key={r} name="report-what" checked={what === r} onChange={() => setWhat(r)} label={REPORT_REASON_TH[r]} wide />
                ))}
              </div>
            </fieldset>

            <label className="block space-y-2">
              <span className="font-semibold">{REPORT_COPY.note}</span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder={REPORT_COPY.notePlaceholder}
                className="block w-full resize-y rounded-xl bg-transparent px-3 py-2 text-base outline-none focus-visible:ring-2"
                style={{ boxShadow: `inset 0 0 0 1px rgba(29,33,31,0.3)` }}
              />
              <span className="block text-right text-xs tabular-nums" style={{ color: noteLength > REPORT_NOTE_MAX ? EL.ember : EL.inkSoft }}>
                {noteLength}/{REPORT_NOTE_MAX}
              </span>
            </label>

            <p className="text-xs" style={{ color: EL.inkSoft }}>
              {REPORT_COPY.urgent}
            </p>
          </div>

          {error && (
            <p role="alert" className="text-sm" style={{ color: EL.ember }}>
              {error}
            </p>
          )}

          <AlertDialogFooter className="gap-2 sm:gap-2">
            <AlertDialogCancel disabled={busy} className="rounded-full border-0 px-5" style={{ boxShadow: `inset 0 0 0 1px ${EL.ink}`, backgroundColor: "transparent" }}>
              {REPORT_COPY.cancel}
            </AlertDialogCancel>
            {/* Not AlertDialogAction: that closes the pop-up before the answer comes back. */}
            <button
              type="button"
              onClick={send}
              disabled={busy || noteLength > REPORT_NOTE_MAX}
              className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-70"
              style={{ backgroundColor: EL.ink, color: EL.cream }}
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} {REPORT_COPY.send}
            </button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** A radio drawn as a pill: the native input stays for keyboards and screen readers. */
function Choice({ name, checked, onChange, label, wide }: { name: string; checked: boolean; onChange: () => void; label: string; wide?: boolean }) {
  return (
    <label
      className={`relative inline-flex min-h-11 cursor-pointer items-center rounded-full px-4 py-2 focus-within:ring-2 ${wide ? "w-full" : ""}`}
      style={checked ? { backgroundColor: EL.ink, color: EL.cream } : { boxShadow: `inset 0 0 0 1px rgba(29,33,31,0.3)` }}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      {label}
    </label>
  );
}
