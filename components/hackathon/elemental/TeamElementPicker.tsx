"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import type { ElementKey } from "@/lib/elemental/core/elements";

import { ELEMENT_CHAPTERS, elementLabel } from "./media";

/**
 * The new lines on this card, reviewed by Gemini and Codex (2026-12-01): both
 * flagged unpicked, savedDemo and lockedUnpicked, that the last pick wins was
 * unsaid, and that the locked line needs the LINE handle. Each problem line is
 * the element's subtitleTh from media.ts, the same line /hackathon/elemental shows.
 */
export const TEAM_ELEMENT_COPY = {
  title: "ธาตุของทีม",
  // "Pick the problem your team wants to solve. Anyone on the team can pick or change it until {until}. The team goes with the last pick."
  intro: (until: string) => `เลือกปัญหาที่ทีมอยากแก้ ใครในทีมก็เลือกหรือเปลี่ยนได้ถึง ${until} ทีมจะใช้ธาตุที่เลือกล่าสุด`,
  // "Not picked yet. If nobody picks by the deadline, staff will pick one."
  unpicked: "ยังไม่ได้เลือก ถ้าไม่มีใครเลือกภายในกำหนด ทีมงานจะเลือกให้",
  saved: "บันทึกแล้ว",
  // "Picked (demo, not really saved)."
  savedDemo: "เลือกแล้ว (เดโม ไม่ได้บันทึกจริง)",
  failed: "บันทึกไม่สำเร็จ ลองอีกครั้ง",
  // "Locked since {until}. To change it, message LINE" + the handle, as a link.
  locked: (until: string) => `ล็อกแล้วตั้งแต่ ${until} ถ้าต้องเปลี่ยน ทักไลน์`,
  // "Not picked. Waiting for staff to pick an element."
  lockedUnpicked: "ยังไม่ได้เลือก รอทีมงานเลือกธาตุให้",
} as const;

type Props = {
  token: string;
  /** The team's element now; null: none picked yet. */
  element: ElementKey | null;
  /** Past ELEMENTAL.teamElementLocksAt: only staff change it now. */
  locked: boolean;
  /** "4 ธ.ค. 18:00 น." (teamElementLockTh). */
  until: string;
  demo?: boolean;
};

type Saved = { ok: true } | { ok: false; locked: boolean };

async function saveElement(token: string, element: ElementKey): Promise<Saved> {
  try {
    const res = await fetch(`/api/hackathon/elemental/${token}/team-element`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ element }),
    });
    if (res.ok) return { ok: true };
    return { ok: false, locked: res.status === 409 };
  } catch {
    return { ok: false, locked: false };
  }
}

/**
 * On the paid page of someone in a team: the team's element, the problem it
 * works on. Any member picks or changes it until the island import on Fri
 * 4 Dec 18:00 (teamElementLocksAt, the same rule as the team-element route);
 * the last pick wins. After that it shows the choice, and only staff change it.
 */
export function TeamElementPicker({ token, element, locked: lockedAtLoad, until, demo }: Props) {
  const router = useRouter();
  const [current, setCurrent] = useState<ElementKey | null>(element);
  const [locked, setLocked] = useState(lockedAtLoad);
  const [saving, setSaving] = useState<ElementKey | null>(null);
  const [status, setStatus] = useState<"saved" | "failed" | null>(null);

  const pick = async (key: ElementKey) => {
    if (saving || key === current) return;
    setSaving(key);
    setStatus(null);
    const result: Saved = demo ? { ok: true } : await saveElement(token, key);
    setSaving(null);
    if (result.ok) {
      setCurrent(key);
      setStatus("saved");
      if (!demo) router.refresh();
      return;
    }
    if (result.locked) return setLocked(true);
    setStatus("failed");
  };

  const chosen = ELEMENT_CHAPTERS.find((c) => c.key === current) ?? null;

  if (locked) {
    return (
      <section data-testid="team-element" className="space-y-3 rounded-2xl border p-5 sm:p-6" style={{ borderColor: "rgba(29,33,31,0.18)" }}>
        <p className="text-lg">{TEAM_ELEMENT_COPY.title}</p>
        {chosen ? (
          <div className="flex items-start gap-3">
            <Dot color={chosen.color} />
            <div>
              <p className="font-semibold">{elementLabel(chosen.th)}</p>
              <p className="text-sm" style={{ color: EL.inkSoft }}>
                {chosen.subtitleTh}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-sm">{TEAM_ELEMENT_COPY.lockedUnpicked}</p>
        )}
        <p className="text-sm" style={{ color: EL.inkSoft }} data-testid="team-element-locked">
          {TEAM_ELEMENT_COPY.locked(until)}{" "}
          <a href={SHIFT_PAYMENT.lineUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
            {SHIFT_PAYMENT.lineId}
          </a>
        </p>
      </section>
    );
  }

  return (
    <section data-testid="team-element" className="space-y-4 rounded-2xl border p-5 sm:p-6" style={{ borderColor: "rgba(29,33,31,0.18)" }}>
      <div className="space-y-1">
        <p className="text-lg" id="team-element-title">
          {TEAM_ELEMENT_COPY.title}
        </p>
        <p className="text-sm" style={{ color: EL.inkSoft }}>
          {TEAM_ELEMENT_COPY.intro(until)}
        </p>
      </div>
      <div role="radiogroup" aria-labelledby="team-element-title" className="grid gap-2">
        {ELEMENT_CHAPTERS.map((chapter) => {
          const on = chapter.key === current;
          return (
            <button
              key={chapter.key}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={saving !== null}
              onClick={() => pick(chapter.key)}
              className="flex min-h-12 w-full items-start gap-3 rounded-xl px-4 py-3 text-left transition-colors disabled:cursor-wait"
              style={{
                boxShadow: on ? `inset 0 0 0 2px ${EL.ink}` : "inset 0 0 0 1px rgba(29,33,31,0.18)",
                backgroundColor: on ? "rgba(29,33,31,0.05)" : "transparent",
              }}
            >
              <Dot color={chapter.color} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{elementLabel(chapter.th)}</span>
                <span className="block text-sm" style={{ color: EL.inkSoft }}>
                  {chapter.subtitleTh}
                </span>
              </span>
              {saving === chapter.key && <Loader2 className="mt-1 h-4 w-4 shrink-0 animate-spin" aria-hidden />}
            </button>
          );
        })}
      </div>
      {!current && (
        <p className="text-sm" style={{ color: EL.inkSoft }}>
          {TEAM_ELEMENT_COPY.unpicked}
        </p>
      )}
      {status === "saved" && (
        <p role="status" className="text-sm">
          {demo ? TEAM_ELEMENT_COPY.savedDemo : TEAM_ELEMENT_COPY.saved}
        </p>
      )}
      {status === "failed" && (
        <p role="alert" className="text-sm" style={{ color: EL.ember }}>
          {TEAM_ELEMENT_COPY.failed}
        </p>
      )}
    </section>
  );
}

function Dot({ color }: { color: string }) {
  return <span aria-hidden className="mt-1.5 h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}
