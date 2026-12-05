"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { DOOR_COPY, type DoorMentorView } from "@/lib/hackathon/elemental/mentor-door";
import { mentorTimeLabel } from "@/lib/elemental/core/mentor";

import { Body, H2, ItemTitle, PrimaryButton, StickyBar, v } from "../share/ui";
import shell from "../share/shell.module.css";

type Picked = { key: string; slot: string; mentorName: string };
type Result = { ok: boolean; text: string };

/** One mentor: a hairline row, the name, then each day's open times as outline buttons; the picked one takes the action colour. */
function MentorCard({ mentor, picked, onPick, disabled }: { mentor: DoorMentorView; picked: string | null; onPick: (p: Picked) => void; disabled: boolean }) {
  const sub = [mentor.title, mentor.org].filter(Boolean).join(" · ");
  return (
    <li className="border-t py-5" style={{ borderColor: v.rule }}>
      <div className="flex items-start gap-4">
        {mentor.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mentor.photoUrl} alt="" width={56} height={56} loading="lazy" className="h-14 w-14 shrink-0 rounded-full object-cover" />
        ) : null}
        <div className="min-w-0">
          <ItemTitle as="p">{mentor.name}</ItemTitle>
          {sub ? <Body secondary>{sub}</Body> : null}
        </div>
      </div>
      {mentor.bio ? (
        <Body secondary className="mt-2 whitespace-pre-line">
          {mentor.bio}
        </Body>
      ) : null}
      <div className="mt-3 space-y-3">
        {mentor.days.map((day) => (
          <div key={day.day}>
            <Body secondary>{day.label}</Body>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {day.slots.map((s) => {
                const on = picked === s.key;
                return (
                  <button
                    key={s.key}
                    type="button"
                    disabled={disabled}
                    aria-pressed={on}
                    onClick={() => onPick({ key: s.key, slot: s.slot, mentorName: mentor.name })}
                    className={`${shell.button} ${shell.secondary} min-h-11 min-w-[4.5rem] rounded-[2px] px-4 text-base tabular-nums`}
                    style={{ fontFamily: EL_FONT.body, fontWeight: 600, ...(on ? { boxShadow: `inset 0 0 0 2px ${v.action}`, color: v.action } : {}) }}
                  >
                    {s.time}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </li>
  );
}

/**
 * The open times, grouped by mentor and day, the team's element owners first.
 * Tap a time, then book it for the team. The server decides everything
 * (who the team is, whether the time is still open); this only sends the
 * picked "<mentor>|<start>" and shows the answer.
 */
export function MentorDoorPicker({
  owners,
  others,
  ownerHead,
  canBook,
}: {
  owners: DoorMentorView[];
  others: DoorMentorView[];
  ownerHead: string;
  canBook: boolean;
}) {
  const router = useRouter();
  const [picked, setPicked] = useState<Picked | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function book() {
    if (!picked || busy) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/hackathon/elemental/mentors/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slot: picked.key }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; already?: boolean; slot?: string; mentorName?: string };
      if (!res.ok) {
        setResult({ ok: false, text: data.error ?? DOOR_COPY.failed });
      } else {
        const when = mentorTimeLabel(data.slot ?? picked.slot);
        const name = data.mentorName || picked.mentorName;
        setResult({ ok: true, text: data.already ? DOOR_COPY.already(when, name) : DOOR_COPY.booked(when, name) });
        setPicked(null);
      }
      router.refresh();
    } catch {
      setResult({ ok: false, text: DOOR_COPY.failed });
    } finally {
      setBusy(false);
    }
  }

  const disabled = busy || !canBook;
  return (
    <div>
      {result ? (
        <p
          role="status"
          className="mt-8 border-y py-4"
          style={{ borderColor: v.rule, fontFamily: EL_FONT.body, fontSize: 16, lineHeight: "26px", color: result.ok ? v.text : v.error }}
        >
          {result.text}
        </p>
      ) : null}

      {owners.length ? (
        <section className="mt-10">
          <H2>{ownerHead}</H2>
          <ul className="mt-3">
            {owners.map((m) => (
              <MentorCard key={m.mentorId} mentor={m} picked={picked?.key ?? null} onPick={setPicked} disabled={disabled} />
            ))}
          </ul>
        </section>
      ) : null}

      {others.length ? (
        <section className="mt-10">
          <H2>{DOOR_COPY.otherHead}</H2>
          <ul className="mt-3">
            {others.map((m) => (
              <MentorCard key={m.mentorId} mentor={m} picked={picked?.key ?? null} onPick={setPicked} disabled={disabled} />
            ))}
          </ul>
        </section>
      ) : null}

      {picked ? (
        <>
          {/* Room for the pinned bar, so it never covers the last times. */}
          <div aria-hidden="true" className="h-28" />
          <StickyBar>
            <div className="flex min-w-0 flex-1 flex-col justify-center">
              <ItemTitle as="p" className="truncate">
                {picked.mentorName}
              </ItemTitle>
              <Body secondary className="tabular-nums">
                {mentorTimeLabel(picked.slot)}
              </Body>
            </div>
            <PrimaryButton onClick={book} disabled={busy} className="shrink-0">
              {busy ? DOOR_COPY.booking : DOOR_COPY.book}
            </PrimaryButton>
          </StickyBar>
        </>
      ) : null}
    </div>
  );
}
