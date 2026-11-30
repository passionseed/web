"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { DOOR_COPY, type DoorMentorView } from "@/lib/hackathon/elemental/mentor-door";
import { mentorTimeLabel } from "@/lib/elemental/core/mentor";

type Picked = { key: string; slot: string; mentorName: string };
type Result = { ok: boolean; text: string };

function MentorCard({ mentor, picked, onPick, disabled }: { mentor: DoorMentorView; picked: string | null; onPick: (p: Picked) => void; disabled: boolean }) {
  const sub = [mentor.title, mentor.org].filter(Boolean).join(" · ");
  return (
    <li className="rounded-2xl border border-white/10 bg-slate-950/55 p-4">
      <p className="text-lg font-semibold text-white">{mentor.name}</p>
      {sub ? <p className="mt-0.5 text-sm text-slate-300">{sub}</p> : null}
      <div className="mt-3 space-y-3">
        {mentor.days.map((day) => (
          <div key={day.day}>
            <p className="text-sm text-slate-400">{day.label}</p>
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
                    className={`min-h-11 min-w-[4.5rem] rounded-full px-4 text-base tabular-nums transition-colors duration-150 disabled:opacity-50 ${
                      on ? "bg-sky-400 text-slate-950" : "border border-sky-300/40 text-sky-100 hover:bg-sky-400/15 active:bg-sky-400/25"
                    }`}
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
    <div className="pb-28">
      {result ? (
        <p role="status" className={`mt-6 rounded-xl px-4 py-3 text-base ${result.ok ? "bg-emerald-400/15 text-emerald-100" : "bg-amber-400/15 text-amber-100"}`}>
          {result.text}
        </p>
      ) : null}

      {owners.length ? (
        <section className="mt-8">
          <h2 className="text-xl font-semibold text-white">{ownerHead}</h2>
          <ul className="mt-3 space-y-3">
            {owners.map((m) => (
              <MentorCard key={m.mentorId} mentor={m} picked={picked?.key ?? null} onPick={setPicked} disabled={disabled} />
            ))}
          </ul>
        </section>
      ) : null}

      {others.length ? (
        <section className="mt-8">
          <h2 className="text-xl font-semibold text-white">{DOOR_COPY.otherHead}</h2>
          <ul className="mt-3 space-y-3">
            {others.map((m) => (
              <MentorCard key={m.mentorId} mentor={m} picked={picked?.key ?? null} onPick={setPicked} disabled={disabled} />
            ))}
          </ul>
        </section>
      ) : null}

      {picked ? (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-slate-950/95 px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <p className="min-w-0 flex-1 text-sm text-slate-200">
              <span className="block truncate font-semibold text-white">{picked.mentorName}</span>
              <span className="tabular-nums">{mentorTimeLabel(picked.slot)}</span>
            </p>
            <button
              type="button"
              onClick={book}
              disabled={busy}
              className="min-h-12 shrink-0 rounded-full bg-sky-400 px-6 text-base font-semibold text-slate-950 transition-colors duration-150 hover:bg-sky-300 disabled:opacity-60"
            >
              {busy ? DOOR_COPY.booking : DOOR_COPY.book}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
