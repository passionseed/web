"use client";

import { X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { AskCoach } from "@/components/shift/high/AskCoach";
import { highAnuphan } from "@/components/shift/high/fonts";
import { PlanetIcon } from "@/components/shift/high/map/PlanetIcon";
import { StationBody, StationHead } from "@/components/shift/high/map/SkySheet";
import s from "@/components/shift/high/map/sky.module.css";
import { stationByN } from "@/lib/content/shift-high";
import type { CoachTeam } from "@/lib/shift-high/coachPrompt";
import { currentZone } from "@/lib/shift-high/reach";
import { rocketColors } from "@/lib/shift-high/rocket";
import { LAST_STATION } from "@/lib/shift-high/teams";

/**
 * What the board bar's ดูเพิ่ม opens (Big, 21 Dec: "show minimap of where ur ship are at, and show
 * the side drawer content"): a drawer over the team's board, so nobody leaves the board to read.
 * On top, the stretch of the journey around the ship: the planet before, the ship's own with the
 * team's rocket docked on it, and the next one; tap one to read it. Under it, the same station sheet as the map's.
 */
export function StationDrawer({
  open,
  onClose,
  station: teamStation,
  focus,
  shipSeed,
  coach = null,
}: {
  open: boolean;
  onClose: () => void;
  /** Where the team's ship is. */
  station: number;
  /** The station the board is working on: the ship's, or the next one while it waits. */
  focus: number;
  shipSeed: number;
  /** The team's own context for ถาม AI on the station being read. */
  coach?: CoachTeam | null;
}) {
  // Which station is being read; back to the board's station each time the drawer opens.
  const [reading, setReading] = useState(focus);
  useEffect(() => {
    if (open) setReading(focus);
  }, [open, focus]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const station = stationByN(reading);
  // No skill levels on the board: the rings show the stage the team is in, like a new sky.
  const levels = useMemo(() => new Map<string, number>(), []);
  const openSkill = () => window.open("/shift-high/skills", "_blank", "noopener");

  return (
    <aside
      className={`${s.boardDrawer} ${highAnuphan.variable}`}
      data-open={open ? "true" : "false"}
      aria-hidden={!open}
      inert={!open}
      aria-label="สถานีของทีม"
    >
      <div className={s.boardDrawerTop}>
        <p className={s.boardDrawerTitle}>เส้นทางของทีม</p>
        <button type="button" className={s.close} onClick={onClose} aria-label="ปิด">
          <X size={20} aria-hidden />
        </button>
      </div>

      <MiniMap teamStation={teamStation} reading={reading} shipSeed={shipSeed} onPick={setReading} />

      {station && (
        <div className={s.boardDrawerBody}>
          <div className={s.head} style={{ marginBottom: 12 }}>
            <StationHead station={station} />
          </div>
          <StationBody
            station={station}
            levels={levels}
            zone={currentZone(teamStation)}
            onSkill={openSkill}
            ship={
              <p className={s.boardDrawerNote}>{whereNote(reading, teamStation, focus)}</p>
            }
          />
          <AskCoach station={reading} team={coach} />
        </div>
      )}
    </aside>
  );
}

/** One line under the sheet: where the team stands against the station being read. */
function whereNote(reading: number, ship: number, focus: number): string {
  if (reading < ship) return "ทีมผ่านสถานีนี้แล้ว";
  if (reading === ship && focus > ship) return "ยานของทีมอยู่ที่นี่ ส่งคำตอบแล้ว รอพี่ตรวจ";
  if (reading === ship) return "ยานของทีมอยู่ที่นี่ ตอบบนบอร์ดแล้วกด ส่งคำตอบ";
  if (reading === focus) return "ทำล่วงหน้าได้ระหว่างรอพี่ตรวจ ยานไปต่อเมื่อพี่ตรวจผ่าน";
  return "ยังไม่ถึง ยานไปต่อเมื่อพี่ๆ ตรวจผ่านสถานีก่อนหน้า";
}

/**
 * Three planets on a dotted line: the station before the ship, the ship's own (bigger, the team's
 * rocket docked on it) and the next one (Big, 21 Dec: "only shows 1 previous and one next").
 */
function MiniMap({
  teamStation,
  reading,
  shipSeed,
  onPick,
}: {
  teamStation: number;
  reading: number;
  shipSeed: number;
  onPick: (n: number) => void;
}) {
  const design = useMemo(() => rocketColors(shipSeed), [shipSeed]);
  const stops = [teamStation - 1, teamStation, teamStation + 1].filter((n) => n >= 1 && n <= LAST_STATION);
  return (
    <ol className={s.miniMap} aria-label={`ยานของทีมอยู่สถานี ${teamStation}`}>
      {stops.map((n) => {
        const st = stationByN(n)!;
        const here = n === teamStation;
        return (
          <li key={n} className={s.miniCell}>
            <button
              type="button"
              className={s.miniStop}
              data-state={n < teamStation ? "done" : here ? "here" : "ahead"}
              aria-current={n === reading ? "true" : undefined}
              aria-label={`สถานี ${n} ${st.name}${here ? " ยานของทีมอยู่ที่นี่" : ""}`}
              onClick={() => onPick(n)}
            >
              <PlanetIcon station={n} size={here ? 58 : 38} />
              {here && (
                <span className={s.miniShip} aria-hidden="true">
                  <Rocket className={s.miniRocket} design={design} idPrefix="mini-rocket" />
                </span>
              )}
            </button>
            <span className={s.miniLabel}>
              <b>{n}</b> {st.name}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
