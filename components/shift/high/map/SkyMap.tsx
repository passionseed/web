"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { ReactNode } from "react";

import { moveShip } from "@/app/shift-high/actions";
import { type Belt, beltByN, MAP_INTRO, SAMPLE_SHIP, SHIP_RULE, SKILLS, skillById } from "@/lib/content/shift-high";
import { currentLevels, newestUnseen, parseSeen, SEEN_GRANTS_KEY, type SkillGrant } from "@/lib/shift-high/progress";
import { currentZone, skillReach } from "@/lib/shift-high/reach";
import { beltPassage, homeStation } from "@/lib/shift-high/sky";

import { onSkyFrame, requestSkyFrame, trackBox } from "./frame";
import m from "./map.module.css";
import s from "./sky.module.css";
import { pointOf, ShipArt, SKY_FULL, SKY_JOURNEY, SkyDefs, SkyScene, STATION_BY_N, stationKey } from "./SkyScene";
import { INTRO_SEEN_KEY, SkyIntro } from "./SkyIntro";
import { LaunchButton } from "./LaunchButton";
import { SkyShip } from "./SkyShip";
import { SkySpace } from "./SkySpace";
import { BeltBody, BeltHead, Sheet, SkillBody, SkillHead, type Snap, StationBody, StationHead } from "./SkySheet";
import { FlyThrough } from "./FlyThrough";
import { GrantMoment } from "./GrantMoment";
import { HomeButton } from "./HomeButton";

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

/** Pixels a frame: faster than this the page is flung, not read. */
const FLING_PX = 40;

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
  /** The three-card intro: shown on a first visit, and again from the link above the sky. */
  const [intro, setIntro] = useState(false);
  /** A level a mentor granted that this device has not shown yet: its moment is open. */
  const [moment, setMoment] = useState<SkillGrant | null>(null);
  /** The belt whose gate the ship is flying through right now. */
  const [flying, setFlying] = useState<Belt | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  /** The sheet's state as of the last render, for handlers that must not change when it does. */
  const sheet = useRef({ open, snap });
  useEffect(() => {
    sheet.current = { open, snap };
  });

  const sky = moons ? SKY_FULL : SKY_JOURNEY;
  const levels = useMemo(() => currentLevels(grants), [grants]);
  const grantAt = useMemo(() => new Map(grants.map((g) => [`${g.skillId}:${g.level}`, g])), [grants]);
  const levelOf = (id: string) => Math.min(levels.get(id) ?? 0, skillById(id)?.levels.length ?? 0);
  /** The team's stage: only its skills are open (see lib/shift-high/reach). */
  const zone = currentZone(ship);

  /** The station in focus: the one in the middle of the screen, the one under the mouse, or the open sheet's. */
  const focus = useRef<number>(station ?? 1);
  /** While a sheet is open, its station holds the focus whatever the scroll says. */
  const held = useRef<number | null>(null);

  /**
   * Marks one station (and its moons) as in focus, straight on the elements. Focus changes while
   * the page scrolls, and a React render of the whole sky per change is what a slow phone feels.
   */
  const showFocus = useCallback((n: number) => {
    focus.current = n;
    const svg = svgRef.current;
    if (!svg) return;
    const on = String(held.current ?? n);
    for (const el of svg.querySelectorAll<SVGElement>("[data-station]")) el.dataset.focus = el.dataset.station === on ? "true" : "false";
  }, []);

  // One pass per frame while scrolling: which planet is nearest the middle of the screen, and how
  // far through each belt the reader is. Nothing is measured here (see frame.ts), and a value is
  // only written when it changed, so a frame with nothing to do costs nothing.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const box = trackBox(svg, sky.w);
    const rocks = new Map(sky.belts.map((belt) => [belt.n, [...svg.querySelectorAll<SVGElement>(`[data-belt="${belt.n}"]`)]]));
    const passage = new Map<number, number>();
    let scrolled = false;
    let lastScroll: number | null = null;
    let settle = 0;
    const focusAt = (y: number) => {
      const nearest = sky.planets.reduce((best, p) => (Math.abs(p.y - y) < Math.abs(best.y - y) ? p : best));
      if (nearest.n !== focus.current) showFocus(nearest.n);
    };
    const stop = onSkyFrame((scrollY, viewH) => {
      const y = box.skyY(scrollY, viewH);
      // Mid-fling the focus and the belts' rocks wait: each change repaints the sky, and nobody can
      // read a planet or watch a rock flying past that fast. Both catch up once the page slows or stops.
      const fast = lastScroll !== null && Math.abs(scrollY - lastScroll) > FLING_PX;
      lastScroll = scrollY;
      window.clearTimeout(settle);
      if (fast) {
        settle = window.setTimeout(requestSkyFrame, 120);
        return;
      }
      // Not before the first scroll: until then the team's own station keeps the focus.
      if (scrolled) focusAt(y);
      if (still.matches) return;
      for (const belt of sky.belts) {
        const t = beltPassage(belt, y);
        if (passage.get(belt.n) === t) continue;
        passage.set(belt.n, t);
        for (const el of rocks.get(belt.n) ?? []) el.style.setProperty("--t", String(t));
      }
    });
    const onScroll = () => {
      scrolled = true;
    };
    window.addEventListener("scroll", onScroll, { passive: true, once: true });
    return () => {
      stop();
      box.stop();
      window.clearTimeout(settle);
      window.removeEventListener("scroll", onScroll);
    };
  }, [sky, showFocus]);

  // Each planet is a place the page likes to rest (see .snap): the browser settles a slow scroll
  // on the nearest one, so there is always one planet at the focus line. Not while a sheet is
  // open, when the page is scrolled to show a planet above the sheet instead.
  useEffect(() => {
    const root = document.documentElement;
    root.style.scrollSnapType = open ? "" : "y proximity";
    return () => {
      root.style.scrollSnapType = "";
    };
  }, [open]);

  // Read after the first paint, so the server and the browser draw the same page first.
  useEffect(() => {
    let seen = true;
    try {
      seen = window.localStorage.getItem(INTRO_SEEN_KEY) !== null;
    } catch {}
    if (!seen) setIntro(true);
  }, []);
  const closeIntro = useCallback(() => {
    setIntro(false);
    try {
      window.localStorage.setItem(INTRO_SEEN_KEY, "1");
    } catch {}
  }, []);

  // A level a mentor granted since this device last looked: its moment opens once, after the intro.
  const own = signedIn && !ownerName;
  useEffect(() => {
    if (!own || intro || !grants.length) return;
    try {
      if (window.localStorage.getItem(INTRO_SEEN_KEY) === null) return;
      const next = newestUnseen(grants, parseSeen(window.localStorage.getItem(SEEN_GRANTS_KEY)));
      if (next && skillById(next.skillId)) setMoment(next);
    } catch {}
  }, [own, intro, grants]);
  const closeMoment = useCallback(() => {
    setMoment(null);
    try {
      const seen = parseSeen(window.localStorage.getItem(SEEN_GRANTS_KEY));
      for (const g of grants) seen.add(g.id);
      window.localStorage.setItem(SEEN_GRANTS_KEY, JSON.stringify([...seen]));
    } catch {}
  }, [grants]);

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

  /**
   * Opens the sheet for a station, a skill or a belt, and scrolls it into the part of the screen
   * the sheet leaves free. The rocket flies to it (see SkyShip). Kept the same function for the
   * sky's whole life, so the sky does not re-render when the sheet moves.
   */
  const select = useCallback((id: string) => {
    setSelected(id);
    setSheetId(id);
    setError(null);
    if (!sheet.current.open || sheet.current.snap === "peek") setSnap("half");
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
  }, [sky]);

  const place = (n: number) =>
    startTransition(async () => {
      setError(null);
      const result = await moveShip(n);
      if (result.ok) setShip(n);
      else setError(result.error);
    });

  /**
   * Through a belt's gate into the next zone: the sheet shuts, the ship flies through the ring, and
   * the page moves on to the zone's first planet. Readers who ask for less motion are just taken there.
   */
  const flyTo = useCallback(
    (belt: Belt) => {
      const svg = svgRef.current;
      const first = sky.planets.find((p) => p.zone === belt.to);
      if (!svg || !first) return;
      const box = svg.getBoundingClientRect();
      window.scrollTo({ top: window.scrollY + box.top + (first.y * box.width) / sky.w - window.innerHeight * 0.45, behavior: "auto" });
    },
    [sky],
  );
  const fly = (belt: Belt) => {
    close();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) flyTo(belt);
    else setFlying(belt);
  };
  const landed = useCallback(() => setFlying(null), []);

  const sheetStation = sheetId?.startsWith("s") ? STATION_BY_N.get(Number(sheetId.slice(1))) : undefined;
  const sheetBelt = sheetId?.startsWith("b") ? beltByN(Number(sheetId.slice(1))) : undefined;
  const sheetSkill = sheetId && !sheetStation && !sheetBelt ? skillById(sheetId) : undefined;
  const shipStation = ship ? STATION_BY_N.get(ship) : undefined;

  // While a sheet is open, its station holds the focus. After every render too: a render of the
  // sky draws its elements afresh, without the focus written on them.
  useEffect(() => {
    held.current = !selected ? null : sheetStation ? sheetStation.n : sheetSkill ? (homeStation(sheetSkill) ?? null) : null;
    showFocus(focus.current);
  });
  const label = `แผนที่ SHIFT High: ออกจากโลก ผ่าน 12 สถานีบนดาวจริง 4 ช่วง กับสกิล ${SKILLS.length} อย่าง${ownerName ? ` ของ${ownerName}` : ""}`;

  return (
    <>
      <SkyDefs />
      {/* The top of the page is a resting place too, or the snapping pulls a reader back to Earth and the title is never read. */}
      <i className={s.snapTop} aria-hidden="true" />

      {/* My ship first: where the team is, and one tap to what that station asks. */}
      {shipStation ? (
        <button type="button" className={s.mine} onClick={() => select(stationKey(shipStation.n))}>
          <ShipArt className={s.mineShip} />
          <span className={s.mineText}>
            <b>{ownerName ? `ยานของ${ownerName}อยู่สถานี ${shipStation.n}` : `ยานเราอยู่สถานี ${shipStation.n}`}</b>
            <span>{projectName ? `${projectName} · ${shipStation.name}` : `สถานี ${shipStation.n} · ${shipStation.name}`}</span>
          </span>
          <svg className={s.mineGo} viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : ownerName ? null : signedIn ? (
        <div className={s.mine} data-empty="true">
          <ShipArt className={s.mineShip} />
          <span className={s.mineText}>
            <b>ยังไม่ได้ปักยาน</b>
            <span>แตะสถานีแรกที่ทีมยังตอบไม่ได้ แล้วกดปักยาน</span>
          </span>
        </div>
      ) : (
        // Signed out there is no ship of theirs yet: the way in is a launch.
        <LaunchButton variant="card" />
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
          </p>
        )}
      </div>
      <p className={s.hint}>
        {signedIn && !ownerName && (
          <>
            {SHIP_RULE.before}
            <em>{SHIP_RULE.em}</em>{" "}
          </>
        )}
        แตะสถานีเพื่อดูว่าต้องทำอะไร แตะดาวสกิลเพื่อดูว่าฝึกได้ที่ไหน{" "}
        <button type="button" className={s.reopen} onClick={() => setIntro(true)}>
          {MAP_INTRO.reopen}
        </button>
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
          <SkyScene sky={sky} levels={levels} ship={ship} zone={zone} selected={selected} here={ownerName ? `ยานของ${ownerName}` : (projectName ?? "ยานของเรา")} onSelect={select} onFocus={showFocus} />
        </svg>
        <SkyShip sky={sky} station={ship} goto={selected} sample={signedIn || ownerName ? undefined : SAMPLE_SHIP} probe={ship !== null} />
        {/* Where the page likes to rest: one invisible mark at each planet's height. */}
        {sky.planets.map((p) => (
          <i key={p.n} className={s.snap} style={{ top: `${((p.y / sky.h) * 100).toFixed(3)}%` }} />
        ))}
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
            <SkillHead skill={sheetSkill} level={levelOf(sheetSkill.id)} reach={skillReach(sheetSkill, zone, levelOf(sheetSkill.id))} />
          ) : sheetBelt ? (
            <BeltHead belt={sheetBelt} />
          ) : null
        }
      >
        {sheetStation && (
          <StationBody
            station={sheetStation}
            levels={levels}
            zone={zone}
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
                <LaunchButton variant="pill" />
              )
            }
          />
        )}
        {sheetSkill && (
          <SkillBody
            skill={sheetSkill}
            level={levelOf(sheetSkill.id)}
            reach={skillReach(sheetSkill, zone, levelOf(sheetSkill.id))}
            ship={ship}
            noteFor={(n) => (ownerName ? undefined : grantAt.get(`${sheetSkill.id}:${n}`)?.evidence)}
            onSelect={select}
          />
        )}
        {sheetBelt && <BeltBody belt={sheetBelt} onFly={fly} />}
      </Sheet>

      {!ownerName && ship !== null && <HomeButton sky={svgRef} watch={`${ship}:${moons}`} hidden={open || intro || Boolean(moment) || Boolean(flying)} />}

      {moment && (
        <GrantMoment
          grant={moment}
          skill={skillById(moment.skillId)!}
          level={levelOf(moment.skillId)}
          onClose={closeMoment}
          onSee={() => {
            closeMoment();
            select(moment.skillId);
          }}
        />
      )}

      {flying && <FlyThrough to={flying.to} onMid={() => flyTo(flying)} onDone={landed} />}

      <SkyIntro open={intro} onClose={closeIntro} />
    </>
  );
}
