"use client";

import { X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { highAnuphan } from "@/components/shift/high/fonts";
import { PlanetIcon } from "@/components/shift/high/map/PlanetIcon";
import { StationBody, StationHead } from "@/components/shift/high/map/SkySheet";
import s from "@/components/shift/high/map/sky.module.css";
import { STATIONS, stationByN } from "@/lib/content/shift-high";
import { currentZone } from "@/lib/shift-high/reach";
import { rocketColors } from "@/lib/shift-high/rocket";
import { ZONES } from "@/lib/shift-high/sky";

/**
 * What the board bar's ดูเพิ่ม opens (Big, 21 Dec: "show minimap of where ur ship are at, and show
 * the side drawer content"): a drawer over the team's board, so nobody leaves the board to read.
 * On top, the journey in small: the four stages and their planets, the team's own rocket at its
 * station; tap any planet to read it. Under it, the same station sheet as the map's.
 */
export function StationDrawer({
  open,
  onClose,
  station: teamStation,
  shipSeed,
}: {
  open: boolean;
  onClose: () => void;
  /** Where the team's ship is. */
  station: number;
  shipSeed: number;
}) {
  // Which station is being read; back to the team's own each time the drawer opens.
  const [reading, setReading] = useState(teamStation);
  useEffect(() => {
    if (open) setReading(teamStation);
  }, [open, teamStation]);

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
              reading === teamStation ? (
                <p className={s.boardDrawerNote}>ยานของทีมอยู่ที่นี่ ตอบบนบอร์ดแล้วกด ส่งคำตอบ</p>
              ) : reading < teamStation ? (
                <p className={s.boardDrawerNote}>ทีมผ่านสถานีนี้แล้ว</p>
              ) : (
                <p className={s.boardDrawerNote}>ยังไม่ถึง ยานไปต่อเมื่อพี่ๆ ตรวจผ่านสถานีก่อนหน้า</p>
              )
            }
          />
        </div>
      )}
    </aside>
  );
}

/** The four stages and their planets; passed and current lit, the rest dim, the team's rocket at its own. */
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
  return (
    <ol className={s.miniMap} aria-label={`ยานของทีมอยู่สถานี ${teamStation}`}>
      {ZONES.map((zone) => (
        <li key={zone.n} className={s.miniZone}>
          <span className={s.miniZoneName}>{zone.name}</span>
          <span className={s.miniStops}>
            {STATIONS.filter((st) => st.planet === zone.n).map((st) => (
              <button
                key={st.n}
                type="button"
                className={s.miniStop}
                data-state={st.n < teamStation ? "done" : st.n === teamStation ? "here" : "ahead"}
                aria-current={st.n === reading ? "true" : undefined}
                aria-label={`สถานี ${st.n} ${st.name}${st.n === teamStation ? " ยานของทีมอยู่ที่นี่" : ""}`}
                onClick={() => onPick(st.n)}
              >
                <PlanetIcon station={st.n} size={30} />
                <span className={s.miniNo}>{st.n}</span>
                {st.n === teamStation && (
                  <span className={s.miniShip} aria-hidden="true">
                    <Rocket className={s.miniRocket} design={design} idPrefix="mini-rocket" />
                  </span>
                )}
              </button>
            ))}
          </span>
        </li>
      ))}
    </ol>
  );
}
