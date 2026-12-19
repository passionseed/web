"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { ReactNode } from "react";

import { moveShip } from "@/app/shift-high/actions";
import { beltByN, SKILLS, skillById } from "@/lib/content/shift-high";
import { currentLevels, type SkillGrant } from "@/lib/shift-high/progress";
import { beltPassage, homeStation } from "@/lib/shift-high/sky";

import m from "./map.module.css";
import s from "./sky.module.css";
import { pointOf, ShipArt, SKY_FULL, SKY_JOURNEY, SkyDefs, SkyScene, STATION_BY_N, stationKey } from "./SkyScene";
import { SkySpace } from "./SkySpace";
import { BeltBody, BeltHead, Sheet, SkillBody, SkillHead, type Snap, StationBody, StationHead } from "./SkySheet";

/** "map" draws the journey alone; "skills" and "both" draw it with every skill as a moon. */
export type SkyLayer = "map" | "skills" | "both";

type Props = {
  grants: SkillGrant[];
  /** Where this student's ship is, or null when it has not been placed. */
  station: number | null;
  signedIn: boolean;
  initialLayer?: SkyLayer;
  /** Set when the sky belongs to someone else: hides the ship button and the mentors' evidence notes. */
  ownerName?: string;
  /** The team's project, named on the ship's strip. There is no project name in the data yet. */
  projectName?: string;
  /**
   * When the two views are two pages (/shift-high/map and /shift-high/skills), the one control
   * moves between them. Without it (a shared sky) the control only changes what is drawn here.
   */
  viewHref?: { journey: string; skills: string };
  /** Rendered under the sky: the privacy picker, or the log-in line. */
  slot?: ReactNode;
};

const VIEWS: { moons: boolean; label: string; key: "journey" | "skills" }[] = [
  { moons: false, label: "เส้นทาง", key: "journey" },
  { moons: true, label: "เส้นทางกับสกิล", key: "skills" },
];

/** Below this width the sheet rises from the bottom and covers half the screen. */
const PHONE = "(max-width: 899px)";

export function SkyMap({ grants, station, signedIn, initialLayer = "both", ownerName, projectName, viewHref, slot }: Props) {
  const [moons, setMoons] = useState(initialLayer !== "map");
  const [selected, setSelected] = useState<string | null>(null);
  /** What the sheet shows. It outlives `selected` so the sheet keeps its content while it slides away. */
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [snap, setSnap] = useState<Snap>("half");
  const [ship, setShip] = useState<number | null>(station);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const svgRef = useRef<SVGSVGElement>(null);
  /** The station in the middle of the screen (or under the mouse): it gets the outline and its skills get names. */
  const [focus, setFocus] = useState<number>(station ?? 1);

  const sky = moons ? SKY_FULL : SKY_JOURNEY;
  const levels = useMemo(() => currentLevels(grants), [grants]);
  const grantAt = useMemo(() => new Map(grants.map((g) => [`${g.skillId}:${g.level}`, g])), [grants]);
  const levelOf = (id: string) => Math.min(levels.get(id) ?? 0, skillById(id)?.levels.length ?? 0);
  const trainable = (id: string) => ship !== null && Boolean(skillById(id)?.stations.includes(ship));

  // The planet nearest the middle of the screen is the one in focus, checked once per frame while scrolling.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const find = () => {
      frame = 0;
      const box = svg.getBoundingClientRect();
      if (!box.width) return;
      const y = ((window.innerHeight / 2 - box.top) * sky.w) / box.width;
      const nearest = sky.planets.reduce((best, p) => (Math.abs(p.y - y) < Math.abs(best.y - y) ? p : best));
      setFocus(nearest.n);
      // How far through each belt the reader is: its rocks fly past by this (see SkyBelt).
      for (const belt of sky.belts) {
        if (still.matches) svg.style.removeProperty(`--t${belt.n}`);
        else svg.style.setProperty(`--t${belt.n}`, String(beltPassage(belt, y)));
      }
    };
    const queue = () => {
      if (!frame) frame = window.requestAnimationFrame(find);
    };
    // Not on load: until the reader scrolls, the ship's own station keeps the focus.
    window.addEventListener("scroll", queue, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
    };
  }, [sky]);

  const close = () => {
    setOpen(false);
    setSelected(null);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  /** Opens the sheet for a station, a skill or a belt, and scrolls it into the part of the screen the sheet leaves free. */
  const select = (id: string) => {
    setSelected(id);
    setSheetId(id);
    setError(null);
    if (!open || snap === "peek") setSnap("half");
    setOpen(true);
    const svg = svgRef.current;
    const point = pointOf(sky, id);
    if (!svg || !point) return;
    const box = svg.getBoundingClientRect();
    const y = box.top + (point.y * box.width) / sky.w;
    const phone = window.matchMedia(PHONE).matches;
    // Already comfortably in view: leave the page where it is.
    if (y > 80 && y < window.innerHeight * (phone ? 0.42 : 0.85)) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: window.scrollY + y - window.innerHeight * (phone ? 0.24 : 0.4), behavior: still ? "auto" : "smooth" });
  };

  const place = (n: number) =>
    startTransition(async () => {
      setError(null);
      const result = await moveShip(n);
      if (result.ok) setShip(n);
      else setError(result.error);
    });

  const sheetStation = sheetId?.startsWith("s") ? STATION_BY_N.get(Number(sheetId.slice(1))) : undefined;
  const sheetBelt = sheetId?.startsWith("b") ? beltByN(Number(sheetId.slice(1))) : undefined;
  const sheetSkill = sheetId && !sheetStation && !sheetBelt ? skillById(sheetId) : undefined;
  const shipStation = ship ? STATION_BY_N.get(ship) : undefined;
  // While a sheet is open, its station holds the focus.
  const shown = sheetStation && selected ? sheetStation.n : selected && sheetSkill ? (homeStation(sheetSkill) ?? focus) : focus;
  const label = `แผนที่ SHIFT High: ออกจากโลก ผ่าน 12 สถานีบนดาวจริง 4 ช่วง กับสกิล ${SKILLS.length} อย่าง${ownerName ? ` ของ${ownerName}` : ""}`;

  return (
    <>
      <SkyDefs />

      {/* My ship first: where the team is, and one tap to what that station asks. */}
      {shipStation ? (
        <button type="button" className={s.mine} onClick={() => select(stationKey(shipStation.n))}>
          <ShipArt className={s.mineShip} />
          <span className={s.mineText}>
            <b>{ownerName ? `ยานของ${ownerName}อยู่สถานี ${shipStation.n}` : `ยานเราอยู่สถานี ${shipStation.n}`}</b>
            <span>{projectName ? `${projectName} · ${shipStation.question}` : shipStation.question}</span>
          </span>
          <svg className={s.mineGo} viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : ownerName ? null : (
        <div className={s.mine} data-empty="true">
          <ShipArt className={s.mineShip} />
          <span className={s.mineText}>
            <b>ยังไม่ได้ปักยาน</b>
            {signedIn ? (
              <span>แตะสถานีแรกที่ทีมยังตอบไม่ได้ แล้วกดปักยาน</span>
            ) : (
              <Link href="/login?next=/shift-high/map">ล็อกอินเพื่อปักยานของทีม</Link>
            )}
          </span>
        </div>
      )}

      <div className={s.bar}>
        <div className={s.toggle} role="group" aria-label="เลือกว่าจะดูอะไร">
          {VIEWS.map((v) =>
            viewHref ? (
              <Link key={v.key} href={viewHref[v.key]} scroll={false} aria-current={moons === v.moons ? "page" : undefined}>
                {v.label}
              </Link>
            ) : (
              <button key={v.key} type="button" aria-pressed={moons === v.moons} onClick={() => setMoons(v.moons)}>
                {v.label}
              </button>
            ),
          )}
        </div>
        {moons && (
          <p className={s.legend}>
            <span>
              <i className={s.swatch} data-kind="on" />
              เลเวลที่ได้แล้ว
            </span>
            <span>
              <i className={s.swatch} data-kind="next" />
              ฝึกต่อได้ที่สถานีของยาน
            </span>
          </p>
        )}
      </div>
      <p className={s.hint}>
        ยานเราอยู่ที่ <em>สถานีแรกที่ยังตอบไม่ได้</em> แตะสถานีเพื่อดูว่าต้องทำอะไร แตะดาวสกิลเพื่อดูว่าฝึกได้ที่ไหน
      </p>

      <div className={s.stage}>
        <SkySpace sky={sky} />
        <svg
          ref={svgRef}
          className={s.sky}
          viewBox={`0 0 ${sky.w} ${sky.h}`}
          role="group"
          aria-label={label}
        >
          <SkyScene sky={sky} levels={levels} ship={ship} selected={selected} focus={shown} here={ownerName ? "ยานอยู่ที่นี่" : "ยานเราอยู่ที่นี่"} onSelect={select} onFocus={setFocus} />
        </svg>
      </div>

      {slot && <div className={s.slot}>{slot}</div>}

      <Sheet
        open={open}
        snap={snap}
        onSnap={setSnap}
        onClose={close}
        label={sheetStation ? `สถานี ${sheetStation.n}` : (sheetSkill?.name ?? sheetBelt?.question ?? "รายละเอียด")}
        contentKey={sheetId}
        head={
          sheetStation ? (
            <StationHead station={sheetStation} />
          ) : sheetSkill ? (
            <SkillHead skill={sheetSkill} level={levelOf(sheetSkill.id)} trainable={trainable(sheetSkill.id)} />
          ) : sheetBelt ? (
            <BeltHead belt={sheetBelt} />
          ) : null
        }
      >
        {sheetStation && (
          <StationBody
            station={sheetStation}
            levels={levels}
            shipAt={ship}
            onSkill={select}
            ship={
              ownerName ? null : signedIn ? (
                <>
                  <button type="button" className={s.btn} disabled={pending || ship === sheetStation.n} onClick={() => place(sheetStation.n)}>
                    {ship === sheetStation.n ? "ยานเราอยู่ที่นี่" : "ยานเราอยู่ที่สถานีนี้"}
                  </button>
                  {error && <p className={m.error}>{error}</p>}
                </>
              ) : (
                <Link className={`${s.btn} ${s.ghost}`} href="/login?next=/shift-high/map">
                  ล็อกอินเพื่อปักยานของทีม
                </Link>
              )
            }
          />
        )}
        {sheetSkill && (
          <SkillBody
            skill={sheetSkill}
            level={levelOf(sheetSkill.id)}
            ship={ship}
            noteFor={(n) => (ownerName ? undefined : grantAt.get(`${sheetSkill.id}:${n}`)?.evidence)}
            onSelect={select}
          />
        )}
        {sheetBelt && <BeltBody belt={sheetBelt} />}
      </Sheet>
    </>
  );
}
