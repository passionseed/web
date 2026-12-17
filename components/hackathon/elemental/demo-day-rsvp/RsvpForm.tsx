"use client";

import { useState, useTransition } from "react";
import { CircleCheck, Loader2, Plus, X } from "lucide-react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ErrorText, Muted, fieldClass, fieldStyle, filled, outline, primaryClass } from "@/components/hackathon/elemental/research/ui";
import { DEMO_DAY, GUEST_RELATIONSHIPS, GUEST_RELATIONSHIP_TH, rsvpFormSchema, type RsvpForm as RsvpFormValues } from "@/lib/hackathon/elemental/demo-day-rsvp";

import { COPY } from "./copy";
import { InfoCard } from "./InfoCard";
import { ParentSignPanel, type SignInput, type SignResult } from "./ParentSignPanel";

type Guest = RsvpFormValues["guests"][number];

export type RsvpInitial = {
  attending: boolean | null;
  parentSigned: { name: string; at: string } | null;
  letterWanted: boolean;
  letterSchool: string;
  letterFullNameTh: string;
  guests: Guest[];
  /** The invitation letter: issued once they asked; ready once staff signed it. */
  letter: { issued: boolean; ready: boolean } | null;
  /** Where the letter downloads from (a test link uses its own route). */
  letterHref?: string;
};

/** The server actions, passed in so the demo page and tests can use stand-ins. */
export type RsvpActions = {
  chooseAttendance: (attending: boolean) => Promise<{ ok: true } | { ok: false; error: string }>;
  saveDetails: (form: RsvpFormValues) => Promise<{ ok: true; guestsAlreadyListed: number } | { ok: false; error: string }>;
  signHere: (input: SignInput) => Promise<SignResult>;
};

/** Sections are plain blocks under a thin rule: no cards inside cards (Angpao, 2026-12-09). */
const sectionStyle = { borderTop: `1px solid ${EL.ink}1f` } as const;
const choice = (on: boolean) => (on ? filled : outline);

function thaiWhen(iso: string): string {
  return new Date(iso).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function RsvpForm({
  studentName,
  teamName,
  initial,
  parentLink,
  late,
  actions,
}: {
  studentName: string;
  teamName: string;
  initial: RsvpInitial;
  parentLink: string;
  late: boolean;
  actions: RsvpActions;
}) {
  const [attending, setAttending] = useState<boolean | null>(initial.attending);
  const [signed, setSigned] = useState(initial.parentSigned);
  const [mode, setMode] = useState<"here" | "link" | null>(null);
  const [copied, setCopied] = useState(false);
  const [letterWanted, setLetterWanted] = useState(initial.letterWanted);
  const [letterSchool, setLetterSchool] = useState(initial.letterSchool);
  const [letterFullNameTh, setLetterFullNameTh] = useState(initial.letterFullNameTh);
  const [guests, setGuests] = useState<Guest[]>(initial.guests);
  const [error, setError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const choose = (value: boolean) =>
    start(async () => {
      setError(null);
      setSavedNote(null);
      const r = await actions.chooseAttendance(value);
      if (r.ok) setAttending(value);
      else setError(r.error);
    });

  const save = () =>
    start(async () => {
      setError(null);
      setSavedNote(null);
      const form: RsvpFormValues = letterWanted
        ? { letterWanted, letterSchool: letterSchool.trim(), letterFullNameTh: letterFullNameTh.trim(), guests }
        : { letterWanted, guests };
      if (!rsvpFormSchema.safeParse(form).success) {
        setError(COPY.invalid);
        return;
      }
      const r = await actions.saveDetails(form);
      if (!r.ok) setError(r.error);
      else
        setSavedNote(
          [COPY.saved, letterWanted ? COPY.letterComing : "", r.guestsAlreadyListed ? COPY.guestsAlreadyListed(r.guestsAlreadyListed) : ""].filter(Boolean).join(" "),
        );
    });

  const share = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share({ title: COPY.parentTitle, url: parentLink }).catch(() => undefined);
    } else {
      await navigator.clipboard?.writeText(parentLink).catch(() => undefined);
      setCopied(true);
    }
  };

  const setGuest = (i: number, patch: Partial<Guest>) => setGuests((gs) => gs.map((g, j) => (j === i ? ({ ...g, ...patch } as Guest) : g)));

  return (
    <div className="space-y-6">
      <InfoCard />
      {late && <ErrorText>{COPY.late}</ErrorText>}

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">{COPY.attendQuestion}</h2>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className={primaryClass} style={choice(attending === true)} disabled={pending} onClick={() => choose(true)} aria-pressed={attending === true}>
            {COPY.attendYes}
          </button>
          <button type="button" className={primaryClass} style={choice(attending === false)} disabled={pending} onClick={() => choose(false)} aria-pressed={attending === false}>
            {COPY.attendNo}
          </button>
        </div>
        {attending === false && <Muted>{COPY.notComingSaved}</Muted>}
      </section>

      {attending === true && (
        <>
          <section className="space-y-3 pt-6" style={sectionStyle}>
            <h2 className="text-xl font-semibold">{COPY.parentHeading}</h2>
            <Muted>{COPY.parentWhy}</Muted>
            {signed && (
              <p className="flex items-center gap-2 font-semibold" role="status">
                <CircleCheck className="h-5 w-5" aria-hidden /> {COPY.signedBy(signed.name, thaiWhen(signed.at))}
              </p>
            )}
            {!signed && <p className="font-semibold" style={{ color: EL.ember }}>{COPY.waitingParent}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" className={primaryClass} style={choice(mode === "here")} onClick={() => setMode("here")}>
                {signed ? COPY.signAgain : COPY.signHere}
              </button>
              <button type="button" className={primaryClass} style={choice(mode === "link")} onClick={() => setMode("link")}>
                {COPY.sendLink}
              </button>
            </div>
            {mode === "here" && (
              <ParentSignPanel
                studentName={studentName}
                teamName={teamName}
                onSign={async (input) => {
                  const r = await actions.signHere(input);
                  if (r.ok) setSigned({ name: input.parentName, at: new Date().toISOString() });
                  return r;
                }}
              />
            )}
            {mode === "link" && (
              <div className="space-y-2">
                <Muted>{COPY.linkHelp}</Muted>
                <input readOnly className={fieldClass} style={fieldStyle} value={parentLink} onFocus={(e) => e.currentTarget.select()} aria-label={COPY.sendLink} />
                <div className="grid grid-cols-2 gap-3">
                  <button type="button" className={primaryClass} style={filled} onClick={share}>
                    {COPY.share}
                  </button>
                  <button
                    type="button"
                    className={primaryClass}
                    style={outline}
                    onClick={async () => {
                      await navigator.clipboard?.writeText(parentLink).catch(() => undefined);
                      setCopied(true);
                    }}
                  >
                    {copied ? COPY.copied : COPY.copy}
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="space-y-3 pt-6" style={sectionStyle}>
            <h2 className="text-xl font-semibold">{COPY.guestsHeading}</h2>
            <Muted>{COPY.guestsHelp}</Muted>
            {guests.map((g, i) => (
              <div key={i} className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">#{i + 1}</span>
                  <button type="button" className="min-h-10 px-2 text-sm underline" onClick={() => setGuests((gs) => gs.filter((_, j) => j !== i))}>
                    <X className="mr-1 inline h-4 w-4" aria-hidden />
                    {COPY.removeGuest}
                  </button>
                </div>
                <label className="block space-y-1">
                  <span className="text-sm">{COPY.guestName}</span>
                  <input className={fieldClass} style={fieldStyle} maxLength={80} value={g.name} onChange={(e) => setGuest(i, { name: e.target.value })} />
                </label>
                <label className="block space-y-1">
                  <span className="text-sm">{COPY.guestContact}</span>
                  <input className={fieldClass} style={fieldStyle} maxLength={120} value={g.contact} onChange={(e) => setGuest(i, { contact: e.target.value })} />
                </label>
                <label className="block space-y-1">
                  <span className="text-sm">{COPY.guestRelationship}</span>
                  <select className={fieldClass} style={fieldStyle} value={g.relationship} onChange={(e) => setGuest(i, { relationship: e.target.value as Guest["relationship"] })}>
                    {GUEST_RELATIONSHIPS.map((r) => (
                      <option key={r} value={r}>
                        {GUEST_RELATIONSHIP_TH[r]}
                      </option>
                    ))}
                  </select>
                </label>
                {g.relationship === "other" && (
                  <label className="block space-y-1">
                    <span className="text-sm">{COPY.guestOther}</span>
                    <input className={fieldClass} style={fieldStyle} maxLength={60} value={g.relationshipOther ?? ""} onChange={(e) => setGuest(i, { relationshipOther: e.target.value })} />
                  </label>
                )}
              </div>
            ))}
            {guests.length < DEMO_DAY.maxGuests && (
              <button
                type="button"
                className={primaryClass}
                style={outline}
                onClick={() => setGuests((gs) => [...gs, { name: "", contact: "", relationship: "parent" }])}
              >
                <Plus className="h-4 w-4" aria-hidden /> {COPY.addGuest}
              </button>
            )}
          </section>

          <section className="space-y-3 pt-6" style={sectionStyle}>
            <h2 className="text-xl font-semibold">{COPY.letterHeading}</h2>
            <Muted>{COPY.letterHelp}</Muted>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className={primaryClass} style={choice(letterWanted)} onClick={() => setLetterWanted(true)} aria-pressed={letterWanted}>
                {COPY.letterYes}
              </button>
              <button type="button" className={primaryClass} style={choice(!letterWanted)} onClick={() => setLetterWanted(false)} aria-pressed={!letterWanted}>
                {COPY.letterNo}
              </button>
            </div>
            {letterWanted && (
              <>
                <label className="block space-y-1">
                  <span className="text-sm font-semibold">{COPY.letterSchool}</span>
                  <input className={fieldClass} style={fieldStyle} maxLength={200} value={letterSchool} onChange={(e) => setLetterSchool(e.target.value)} />
                </label>
                <label className="block space-y-1">
                  <span className="text-sm font-semibold">{COPY.letterFullName}</span>
                  <input className={fieldClass} style={fieldStyle} maxLength={200} value={letterFullNameTh} onChange={(e) => setLetterFullNameTh(e.target.value)} />
                </label>
                {initial.letter?.issued &&
                  (initial.letter.ready ? (
                    <a href={initial.letterHref ?? "/api/hackathon/elemental/demo-day/letter"} className={primaryClass} style={outline}>
                      {COPY.letterDownload}
                    </a>
                  ) : (
                    <Muted>{COPY.letterComing}</Muted>
                  ))}
              </>
            )}
          </section>

          <button type="button" className={`${primaryClass} w-full`} style={filled} disabled={pending} onClick={save}>
            {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {COPY.save}
          </button>
        </>
      )}

      {error && <ErrorText>{error}</ErrorText>}
      {savedNote && (
        <p className="flex items-center gap-2 font-semibold" role="status">
          <CircleCheck className="h-5 w-5" aria-hidden /> {savedNote}
        </p>
      )}
    </div>
  );
}
