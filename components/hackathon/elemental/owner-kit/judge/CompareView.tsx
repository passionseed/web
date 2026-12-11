"use client";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { SCORE_FIELDS, SCORE_MAX, scoreCriteria, type JudgeTeam } from "@/lib/hackathon/elemental/final-score";
import { compareRows, type Entry } from "@/lib/hackathon/elemental/judge-desk";

import { RULE } from "../kit-ui";
import { FOCUS, fine, soft, type ElementInfo } from "./ui";

/** One cell per point, filled up to the score. */
function Meter({ value, accent, label }: { value: number | undefined; accent: string; label: string }) {
  return (
    <span className="flex gap-[2px]" role="img" aria-label={`${label} ${value ?? "-"} จาก ${SCORE_MAX}`}>
      {Array.from({ length: SCORE_MAX }, (_, i) => i + 1).map((n) => (
        <span key={n} className="h-3 w-1 sm:w-1.5" style={{ backgroundColor: value !== undefined && n <= value ? accent : "rgba(243,239,230,0.14)" }} />
      ))}
    </span>
  );
}

/**
 * Every team the judge has scored, side by side, highest total first. Seeing
 * them together catches drift: a team scored early, before the judge had a
 * feel for the field, can be checked against the later ones.
 */
export function CompareView({
  teams,
  entryOf,
  elements,
  onOpen,
}: {
  teams: JudgeTeam[];
  entryOf: (id: string) => Entry;
  elements: ElementInfo;
  onOpen: (id: string) => void;
}) {
  const { scored, open } = compareRows(teams, entryOf);
  const criteria = scoreCriteria();
  const pitchNo = new Map(teams.map((t, i) => [t.id, i + 1]));

  return (
    <section aria-labelledby="compare-heading" className="mt-8">
      <h2 id="compare-heading" className="text-[26px] leading-[1.25]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
        เทียบทุกทีมที่ให้คะแนนแล้ว
      </h2>
      <p className="mt-2 max-w-[640px] text-[15px] leading-[1.6]" style={soft}>
        เรียงจากคะแนนรวมที่คุณให้ ถ้าลำดับไหนดูไม่ตรงกับที่รู้สึก กดที่ทีมเพื่อกลับไปดูเกณฑ์อีกครั้ง
      </p>

      {scored.length === 0 ? (
        <p className="mt-6 text-[16px]" style={soft}>
          ยังไม่มีทีมที่ให้คะแนนครบ 4 ข้อ
        </p>
      ) : (
        <ol className="mt-6">
          <li aria-hidden="true" className="hidden grid-cols-[56px_1fr_repeat(4,72px)] items-end gap-3 pb-2 text-[12px] sm:grid" style={{ ...fine, fontFamily: EL_FONT.mono }}>
            <span>รวม</span>
            <span>ทีม</span>
            {criteria.map(({ field, criterion }) => (
              <span key={field} className="leading-[1.3]">
                {criterion.name}
              </span>
            ))}
          </li>
          {scored.map((t) => {
            const entry = entryOf(t.id);
            const accent = elements[t.element]?.color ?? EL.cream;
            return (
              <li key={t.id} style={{ borderTop: RULE }}>
                <button
                  type="button"
                  onClick={() => onOpen(t.id)}
                  className={`grid w-full grid-cols-[56px_1fr] items-center gap-x-3 gap-y-2 py-3 text-left sm:grid-cols-[56px_1fr_repeat(4,72px)] ${FOCUS}`}
                >
                  <span className="text-[22px]" style={{ fontFamily: EL_FONT.mono }}>
                    {t.total}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[17px]">
                      <span style={{ fontFamily: EL_FONT.mono, fontSize: 13, ...fine }}>#{pitchNo.get(t.id)}</span> {t.label}
                    </span>
                    {t.work.title && (
                      <span className="block truncate text-[14px]" style={soft}>
                        {t.work.title}
                      </span>
                    )}
                  </span>
                  <span className="col-span-2 flex flex-wrap gap-x-4 gap-y-1 pl-[68px] sm:contents sm:pl-0">
                    {SCORE_FIELDS.map((f, i) => (
                      <Meter key={f} value={entry.scores[f]} accent={accent} label={criteria[i].criterion.name} />
                    ))}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {open.length > 0 && (
        <div className="mt-8">
          <p className="text-[15px]" style={soft}>
            ยังไม่ครบ 4 ข้อ
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {open.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => onOpen(t.id)} className={`min-h-10 px-3 text-[15px] ${FOCUS}`} style={{ border: `1px dashed ${EL.creamSoft}`, color: EL.cream }}>
                  <span style={{ fontFamily: EL_FONT.mono, fontSize: 13, ...fine }}>#{pitchNo.get(t.id)}</span> {t.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
