"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { EL, EL_FONT, EL_PAPER } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

/**
 * The team's element on a paid page: any member picks once, from the five
 * elements (founder decision 2026-11-30). Once picked it shows as chosen;
 * staff change it if a team asks, and assign one to teams that never pick.
 * The island puts the team in that element's part of the map.
 */

type ElementKey = (typeof ELEMENTAL.elements)[number]["key"];

function thaiName(key: string | null): string | null {
  return ELEMENTAL.elements.find((e) => e.key === key)?.th ?? null;
}

export function TeamElementPicker({ token, element: initial, demo }: { token: string; element: string | null; demo?: boolean }) {
  const [element, setElement] = useState<string | null>(initial);
  const [choice, setChoice] = useState<ElementKey | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function confirm() {
    if (!choice || saving) return;
    if (demo) {
      setElement(choice);
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      const res = await fetch(`/api/hackathon/elemental/${token}/team-element`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ element: choice }),
      });
      const data = (await res.json().catch(() => null)) as { element?: string } | null;
      if (!res.ok || !data?.element) throw new Error("failed");
      // 'taken' also lands here: a teammate picked first, so show theirs.
      setElement(data.element);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  const chosen = thaiName(element);
  return (
    <div className="space-y-3 rounded-2xl p-5" style={{ boxShadow: `inset 0 0 0 1px ${EL.ink}` }} data-testid="team-element">
      {/* [TH-REVIEW] "Your team's element" */}
      <p className="text-xl" style={{ fontFamily: EL_FONT.display }}>ธาตุของทีม</p>
      {chosen ? (
        <>
          {/* [TH-REVIEW] "Your team picked <element>. To change it, message the staff." */}
          <p className="text-lg">ทีมเลือกธาตุ{chosen}แล้ว</p>
          <p className="text-sm" style={{ color: EL.inkSoft }}>ถ้าต้องการเปลี่ยน ทักทีมงาน</p>
        </>
      ) : (
        <>
          {/* [TH-REVIEW] "Pick once: anyone on the team can. Teams that haven't picked by the opening get one from the staff." */}
          <p className="text-sm" style={{ color: EL.inkSoft }}>
            เลือกได้ครั้งเดียว ใครในทีมเลือกก็ได้ ทีมที่ยังไม่เลือกก่อนวันเปิดงาน ทีมงานจะเลือกให้
          </p>
          <div className="flex flex-wrap gap-2" role="radiogroup">
            {ELEMENTAL.elements.map((e) => (
              <button
                key={e.key}
                type="button"
                role="radio"
                aria-checked={choice === e.key}
                onClick={() => setChoice(e.key)}
                className="rounded-full px-4 py-2 text-base"
                style={
                  choice === e.key
                    ? { backgroundColor: EL.ink, color: EL.cream }
                    : { boxShadow: `inset 0 0 0 1px ${EL.ink}` }
                }
              >
                {e.th}
              </button>
            ))}
          </div>
          {choice && (
            <button
              type="button"
              onClick={confirm}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-base font-semibold"
              style={{ backgroundColor: EL_PAPER.action, color: EL_PAPER.actionInk }}
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {/* [TH-REVIEW] "Confirm <element>: you can't change it yourself afterwards" */}
              ยืนยันธาตุ{thaiName(choice)} เปลี่ยนเองไม่ได้แล้ว
            </button>
          )}
          {/* [TH-REVIEW] "Couldn't save. Try again." */}
          {failed && <p className="text-sm" style={{ color: EL_PAPER.error }}>บันทึกไม่สำเร็จ ลองอีกครั้ง</p>}
        </>
      )}
    </div>
  );
}
