"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { ReactNode } from "react";

import { moveShip } from "@/app/shift-high/actions";
import { SKILLS, STATIONS, skillById } from "@/lib/content/shift-high";
import { currentLevels, type SkillGrant } from "@/lib/shift-high/progress";
import { PLANET_FRAME, planetFrames, PLANETS, starPlanet } from "@/lib/shift-high/sky";

import m from "./map.module.css";
import { PHONE_NAME, PlanetPager } from "./PlanetPager";
import s from "./sky.module.css";
import { SkyPan } from "./SkyPan";
import { pointOf, ShipArt, SKY, SkyDefs, SkyScene, STATION_BY_N, stationKey } from "./SkyScene";
import { Sheet, SkillBody, SkillHead, SkillRow, type Snap, StationBody, StationHead } from "./SkySheet";

export type SkyLayer = "map" | "skills" | "both";

type Props = {
  grants: SkillGrant[];
  /** Where this student's ship is, or null when it has not been placed. */
  station: number | null;
  signedIn: boolean;
  initialLayer?: SkyLayer;
  /** Set when the sky belongs to someone else: hides the ship button and the mentors' evidence notes. */
  ownerName?: string;
  /** Rendered under the sky, above the lists: the privacy picker, or the log-in line. */
  slot?: ReactNode;
};

const FRAMES = planetFrames(SKY);
const STAR_PLANET = new Map(SKY.stars.map((star) => [star.id, starPlanet(star, SKY.stations) ?? 1]));

const LAYERS: { id: SkyLayer; label: string }[] = [
  { id: "map", label: "สถานี" },
  { id: "skills", label: "สกิล" },
  { id: "both", label: "ทั้งคู่" },
];

/** The phone layout (one planet per screen, a sheet from the bottom) applies below this width. */
const PHONE = "(max-width: 899px)";

function planetOfId(id: string): number {
  return id.startsWith("s") && STATION_BY_N.has(Number(id.slice(1))) ? STATION_BY_N.get(Number(id.slice(1)))!.planet : (STAR_PLANET.get(id) ?? 1);
}

export function SkyMap({ grants, station, signedIn, initialLayer = "both", ownerName, slot }: Props) {
  const [layer, setLayer] = useState<SkyLayer>(initialLayer);
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  /** What the sheet shows. It outlives `selected` so the sheet keeps its content while it slides away. */
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [snap, setSnap] = useState<Snap>("half");
  /** The planet a phone shows. It starts on the ship's planet, so the server already draws the right one. */
  const [planet, setPlanet] = useState<number>(station ? (STATION_BY_N.get(station)?.planet ?? 1) : 1);
  const [lift, setLift] = useState(0);
  const [ship, setShip] = useState<number | null>(station);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const stageRef = useRef<HTMLDivElement>(null);

  const levels = useMemo(() => currentLevels(grants), [grants]);
  const grantAt = useMemo(() => new Map(grants.map((g) => [`${g.skillId}:${g.level}`, g])), [grants]);
  const levelOf = (id: string) => Math.min(levels.get(id) ?? 0, skillById(id)?.levels.length ?? 0);
  const trainable = (id: string) => ship !== null && Boolean(skillById(id)?.stations.includes(ship));

  const close = () => {
    setOpen(false);
    setSelected(null);
    setLift(0);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      setSelected(null);
      setLift(0);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  /**
   * Opens the sheet for a station or a skill. On a phone it also flies to that thing's planet and,
   * when the tap came from the sky, brings the sky to the top of the screen and raises it enough
   * that the half-open sheet does not cover what was tapped.
   */
  const select = (id: string, from: "sky" | "list" = "list") => {
    setSelected(id);
    setSheetId(id);
    setError(null);
    if (!open || snap === "peek") setSnap("half");
    setOpen(true);
    const next = planetOfId(id);
    setPlanet(next);
    const stage = stageRef.current;
    const point = pointOf(id);
    const frame = FRAMES.find((f) => f.n === next);
    if (!stage || !point || !frame || !window.matchMedia(PHONE).matches) return;
    const box = stage.getBoundingClientRect();
    if (!box.width) return;
    const scale = box.width / PLANET_FRAME.w;
    // Where the stage will sit: at the top after a tap in the sky, else wherever it is now.
    const top = from === "sky" ? 8 : box.top;
    const clear = window.innerHeight * 0.5 - top - 72;
    const y = (frame.ty + frame.k * point.y) * scale;
    setLift(Math.max(0, (y - clear) / scale));
    if (from === "sky") {
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: window.scrollY + box.top - 8, behavior: still ? "auto" : "smooth" });
    }
  };

  const goPlanet = (n: number) => {
    setPlanet(n);
    setLift(0);
  };

  const place = (n: number) =>
    startTransition(async () => {
      setError(null);
      const result = await moveShip(n);
      if (result.ok) setShip(n);
      else setError(result.error);
    });

  const active = hovered ?? selected;
  const sheetStation = sheetId?.startsWith("s") ? STATION_BY_N.get(Number(sheetId.slice(1))) : undefined;
  const sheetSkill = sheetId && !sheetStation ? skillById(sheetId) : undefined;
  const shipStation = ship ? STATION_BY_N.get(ship) : undefined;
  const label = `แผนที่ SHIFT High: 4 ดาว 12 สถานี กับสกิล ${SKILLS.length} ดวง${ownerName ? ` ของ${ownerName}` : ""}`;
  const scene = (nameSize: number, onHover?: Parameters<typeof SkyScene>[0]["onHover"]) => (
    <SkyScene levels={levels} ship={ship} active={active} selected={selected} nameSize={nameSize} onSelect={(id) => select(id, "sky")} onHover={onHover} />
  );

  return (
    <>
      <SkyDefs />

      {/* My ship first: where the team is, and one tap to what that station asks. */}
      {shipStation ? (
        <button type="button" className={s.mine} onClick={() => select(stationKey(shipStation.n), "sky")}>
          <ShipArt className={s.mineShip} />
          <span className={s.mineText}>
            <b>{ownerName ? `ยานของ${ownerName}อยู่สถานี ${shipStation.n}` : `ยานเราอยู่สถานี ${shipStation.n}`}</b>
            <span>{shipStation.question}</span>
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

      <SkyPan label={label} layer={layer} focused={Boolean(active)} docked={open} onSelect={(id) => select(id, "sky")} onBackground={close} onHover={setHovered}>
        {scene}
      </SkyPan>

      <PlanetPager
        frames={FRAMES}
        planet={planet}
        lift={lift}
        label={label}
        layer={layer}
        focused={Boolean(active)}
        stageRef={stageRef}
        onPlanet={goPlanet}
        onSelect={(id) => select(id, "sky")}
        onBackground={close}
      >
        {scene(PHONE_NAME)}
      </PlanetPager>

      <div className={s.bar}>
        <div className={s.toggle} role="group" aria-label="เลือกว่าจะดูอะไร">
          {LAYERS.map((l) => (
            <button key={l.id} type="button" aria-pressed={layer === l.id} onClick={() => setLayer(l.id)}>
              {l.label}
            </button>
          ))}
        </div>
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
      </div>

      <p className={s.hint}>
        ยานเราอยู่ที่ <em>สถานีแรกที่ยังตอบไม่ได้</em> แตะสถานีเพื่อดูว่าต้องทำอะไร แตะดาวสกิลเพื่อดูว่าฝึกได้ที่ไหน
      </p>
      {slot && <div className={s.slot}>{slot}</div>}

      {/* The same things as a list: every station and skill of a planet, by name, each a full-width row. */}
      <div className={s.lists} data-layer={layer}>
        {PLANETS.map((p) => {
          const stations = STATIONS.filter((st) => st.planet === p.n);
          const numbers = new Set(stations.map((st) => st.n));
          const skills = SKILLS.filter((skill) => skill.stations.some((n) => numbers.has(n)));
          return (
            <section key={p.n} className={s.group} data-current={p.n === planet ? "true" : "false"} aria-label={`ดาว ${p.n} ${p.name}`}>
              <h2 className={s.groupName}>
                <b>{p.n}</b>
                {p.name}
              </h2>
              <ul className={`${s.rows} ${s.stationRows}`}>
                {stations.map((st) => (
                  <li key={st.n}>
                    <button type="button" className={s.row} onClick={() => select(stationKey(st.n))}>
                      <span className={s.stationNo}>{st.n}</span>
                      <span className={s.rowText}>
                        <b>{st.question}</b>
                        {ship === st.n && <small className={s.here}>{ownerName ? "ยานอยู่ที่นี่" : "ยานเราอยู่ที่นี่"}</small>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <ul className={`${s.rows} ${s.skillRows}`}>
                {skills.map((skill) => (
                  <li key={skill.id}>
                    <SkillRow skill={skill} level={levelOf(skill.id)} trainable={trainable(skill.id)} onSelect={select} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <Sheet
        open={open}
        snap={snap}
        onSnap={setSnap}
        onClose={close}
        label={sheetStation ? `สถานี ${sheetStation.n}` : (sheetSkill?.name ?? "รายละเอียด")}
        contentKey={sheetId}
        head={
          sheetStation ? (
            <StationHead station={sheetStation} />
          ) : sheetSkill ? (
            <SkillHead skill={sheetSkill} level={levelOf(sheetSkill.id)} trainable={trainable(sheetSkill.id)} />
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
      </Sheet>
    </>
  );
}
