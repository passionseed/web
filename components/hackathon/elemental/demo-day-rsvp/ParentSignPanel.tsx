"use client";

import { useState, useTransition } from "react";
import { CircleCheck, Loader2 } from "lucide-react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ErrorText, Muted, fieldClass, fieldStyle, filled, primaryClass } from "@/components/hackathon/elemental/research/ui";
import type { Stroke } from "@/lib/hackathon/elemental/demo-day-rsvp";

import { COPY, consentTextTh } from "./copy";
import { SignaturePad } from "./SignaturePad";

export type SignInput = { parentName: string; relationship: string; photoOk: boolean; strokes: Stroke[] };
export type SignResult = { ok: true } | { ok: false; error: string };

/**
 * What the parent reads and signs, on the student's phone or their own. The
 * signature drawn on the pad is the consent: there is no upload and no tick
 * that counts on its own (Angpao, 2026-12-09). The photo tick is separate and
 * never pre-ticked.
 */
export function ParentSignPanel({
  studentName,
  teamName,
  onSign,
  clock,
}: {
  studentName: string;
  teamName: string;
  onSign: (input: SignInput) => Promise<SignResult>;
  clock?: () => number;
}) {
  const [parentName, setParentName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [photoOk, setPhotoOk] = useState(false);
  const [strokes, setStrokes] = useState<Stroke[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const ready = parentName.trim().length > 0 && relationship.trim().length > 0 && strokes !== null;

  if (done) {
    return (
      <p className="flex items-center gap-2 font-semibold" style={{ color: EL.ink }} role="status">
        <CircleCheck className="h-5 w-5" aria-hidden /> {COPY.signedOk}
      </p>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl bg-white/60 p-4 sm:p-5" style={{ boxShadow: `inset 0 0 0 1px ${EL.ink}22` }}>
      <h3 className="text-lg font-semibold">{COPY.parentTitle}</h3>
      <Muted>ทีม {teamName}</Muted>
      <p className="text-[15px] leading-relaxed">{consentTextTh(studentName)}</p>
      <label className="block space-y-1">
        <span className="text-sm font-semibold">{COPY.parentName}</span>
        <input className={fieldClass} style={fieldStyle} value={parentName} maxLength={120} onChange={(e) => setParentName(e.target.value)} autoComplete="name" />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold">{COPY.parentRelationship}</span>
        <input className={fieldClass} style={fieldStyle} value={relationship} maxLength={60} onChange={(e) => setRelationship(e.target.value)} />
      </label>
      <label className="flex items-start gap-3 text-[15px] leading-relaxed">
        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={photoOk} onChange={(e) => setPhotoOk(e.target.checked)} />
        <span>{COPY.photo}</span>
      </label>
      <SignaturePad onChange={setStrokes} clock={clock} />
      {error && <ErrorText>{error}</ErrorText>}
      <button
        type="button"
        className={`${primaryClass} w-full`}
        style={filled}
        disabled={!ready || pending}
        onClick={() =>
          start(async () => {
            if (!strokes) return;
            setError(null);
            const r = await onSign({ parentName: parentName.trim(), relationship: relationship.trim(), photoOk, strokes });
            if (r.ok) setDone(true);
            else setError(r.error);
          })
        }
      >
        {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {COPY.confirm}
      </button>
    </div>
  );
}
