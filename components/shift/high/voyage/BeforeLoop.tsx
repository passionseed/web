"use client";

import { useRouter } from "next/navigation";

import { AskScreen, Picks } from "@/components/shift/high/loop/Ask";
import { LineBox } from "@/components/shift/high/loop/LineBox";
import { CIRCLES, circleOf } from "@/lib/content/shift-high/voyage";
import { type Before, LINE_MAX, ROLE_MAX, startAhead } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";

import { useVoyage, useVoyageDraft } from "./VoyageProvider";

const ASKS = ["circle", "role", "did", "think"] as const;
type Ask = (typeof ASKS)[number];
type Draft = Omit<Before, "circle"> & { circle: Before["circle"] | undefined; step: number };

/** DRAFT */
const WORDS: Record<Ask, { ask: string; under?: string; gap: string }> = {
  circle: { ask: "คุยกับใครมาแล้ว", gap: "เลือก 1 ข้อ" },
  role: { ask: "เขาเป็นใคร", under: "ไม่ต้องใส่ชื่อ คนที่บอกอะไรเรามากที่สุด", gap: "บอกว่าเขาเป็นใคร" },
  did: { ask: "เขาทำหรือเล่าอะไร", under: "เอาสิ่งที่เกิดขึ้นจริง ไม่ใช่คำชม", gap: "เขียนสั้นๆ 1 อย่าง" },
  think: { ask: "เราเลยคิดว่าอะไร", gap: "เขียนสั้นๆ 1 บรรทัด" },
};

/** A team that met real people before it came to us writes the one that taught it most, then picks its own loop. */
export function BeforeLoop() {
  const { mine: team, update } = useVoyage();
  const router = useRouter();
  const [draft, setDraft] = useVoyageDraft<Draft>(`before:${team.id}`, { circle: undefined, role: "", did: "", think: "", step: 0 });
  const at = ASKS[draft.step];
  const { ask, under, gap } = WORDS[at];

  const next = (patch: Partial<Draft> = {}) => {
    if (draft.step < ASKS.length - 1) return setDraft({ ...patch, step: draft.step + 1 });
    update(team.id, (old) => startAhead(old, draft as Before));
    router.push(VOYAGE_ROUTES.plan);
  };
  return (
    <AskScreen
      key={at}
      ask={ask}
      under={under}
      place={draft.step}
      count={ASKS.length}
      home={{ href: VOYAGE_ROUTES.sky, label: "ท้องฟ้าของทีม" }}
      onBack={() => setDraft({ step: draft.step - 1 })}
      gap={draft[at]?.trim() ? null : gap}
      onNext={() => next()}
      next={at === "circle" ? null : undefined}
    >
      {at === "circle" ? (
        <Picks options={CIRCLES} chosen={draft.circle ?? null} onPick={(circle) => next({ circle })} />
      ) : (
        <LineBox aria-label={ask} rows={at === "role" ? 1 : 3} max={at === "role" ? ROLE_MAX : LINE_MAX} placeholder={at === "role" ? circleOf(draft.circle)?.role : undefined} value={draft[at]} onChange={(e) => setDraft({ [at]: e.target.value })} />
      )}
    </AskScreen>
  );
}
