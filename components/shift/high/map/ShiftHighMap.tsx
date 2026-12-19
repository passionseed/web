"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";

import { moveShip } from "@/app/shift-high/actions";
import { STATIONS, skillById } from "@/lib/content/shift-high";
import type { Station } from "@/lib/content/shift-high/types";

import s from "./map.module.css";

/** Four planets in a row; each planet's stations sit across its face, one route runs through all of them. */
const PLANETS = [
  { n: 1, name: "ปัญหา", cx: 230, cy: 330, r: 150, fill: "#ffc33e", ink: "#01062b" },
  { n: 2, name: "ทางแก้", cx: 600, cy: 270, r: 125, fill: "#ff8f1a", ink: "#01062b" },
  { n: 3, name: "ตลาด", cx: 950, cy: 330, r: 125, fill: "#c0397a", ink: "#fff8ec" },
  { n: 4, name: "บริษัท", cx: 1300, cy: 270, r: 150, fill: "#8a2a55", ink: "#fff8ec" },
] as const;

type Point = { x: number; y: number; station: Station };

function layout(): Point[] {
  const points: Point[] = [];
  for (const planet of PLANETS) {
    const here = STATIONS.filter((st) => st.planet === planet.n);
    here.forEach((station, i) => {
      const f = here.length === 1 ? 0 : (i / (here.length - 1)) * 2 - 1;
      const bend = Math.sin((f + 1) * Math.PI) * 24 * (planet.n % 2 ? 1 : -1);
      points.push({ x: planet.cx + f * planet.r * 0.6, y: planet.cy + bend, station });
    });
  }
  return points;
}

function routePath(points: { x: number; y: number }[]): string {
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    d += ` C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6}, ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6}, ${p2.x} ${p2.y}`;
  }
  return d;
}

function Rocket({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y - 58}) rotate(180) scale(0.8)`} aria-hidden>
      <path d="M0 -40 C 14 -26, 16 -6, 12 16 L -12 16 C -16 -6, -14 -26, 0 -40 Z" fill="#fff8ec" />
      <circle cx={0} cy={-12} r={5.5} fill="#01062b" />
      <path d="M-12 2 L -23 21 L -10 16 Z M12 2 L 23 21 L 10 16 Z" fill="#ff8f1a" />
    </g>
  );
}

export function ShiftHighMap({ myStation, signedIn }: { myStation: number | null; signedIn: boolean }) {
  const points = layout();
  const start = { x: 40, y: 430 };
  const d = routePath([start, ...points]);
  const [open, setOpen] = useState<Station | null>(null);
  const [ship, setShip] = useState<number | null>(myStation);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const place = (n: number) =>
    startTransition(async () => {
      setError(null);
      const result = await moveShip(n);
      if (result.ok) setShip(n);
      else setError(result.error);
    });

  return (
    <>
      <div className={s.mapBox}>
        <svg className={s.map} viewBox="0 0 1500 560" role="img" aria-label="แผนที่ SHIFT High: 4 ดาว 12 สถานี">
          {PLANETS.map((p) => (
            <g key={p.n}>
              <circle cx={p.cx} cy={p.cy} r={p.r} fill={p.fill} />
              <text x={p.cx} y={p.cy - p.r - 22} textAnchor="middle" fill="#fff8ec" fontSize={30} fontWeight={600}>
                {`ดาว ${p.n} · ${p.name}`}
              </text>
            </g>
          ))}
          <path d={d} fill="none" stroke="#01062b" strokeWidth={12} strokeLinecap="round" opacity={0.5} />
          <path d={d} fill="none" stroke="#fff8ec" strokeWidth={4} strokeDasharray="3 13" strokeLinecap="round" />
          {points.map(({ x, y, station }) => (
            <g
              key={station.n}
              className={s.station}
              role="button"
              tabIndex={0}
              aria-label={`สถานี ${station.n}: ${station.question}`}
              onClick={() => setOpen(station)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                setOpen(station);
              }}
            >
              <circle className="ring" cx={x} cy={y} r={34} fill="transparent" stroke="transparent" strokeWidth={4} />
              <circle className="node" cx={x} cy={y} r={25} fill="#fff8ec" stroke="#01062b" strokeWidth={4} />
              <text x={x} y={y + 8} textAnchor="middle" fontSize={22} fontWeight={700} fill="#01062b">
                {station.n}
              </text>
            </g>
          ))}
          {ship !== null && points[ship - 1] && <Rocket x={points[ship - 1].x} y={points[ship - 1].y} />}
        </svg>
      </div>
      <p className={s.rule}>
        ยานเราอยู่ที่ <em>สถานีแรกที่ยังตอบไม่ได้</em> แตะสถานีเพื่อดูว่าต้องทำอะไร
      </p>

      <aside className={s.sheet} data-open={open ? "true" : "false"} aria-hidden={!open}>
        {open && (
          <>
            <div className={s.sheetHead}>
              <div>
                <p className={s.kicker}>{`ดาว ${open.planet} · สถานี ${open.n}`}</p>
                <h2 className={s.h2}>{open.question}</h2>
              </div>
              <button className={s.close} onClick={() => setOpen(null)} aria-label="ปิด">
                ×
              </button>
            </div>

            <p className={s.label}>ทำไมต้องรู้</p>
            <p className={s.p}>{open.soWhat}</p>

            <p className={s.label}>เมนเทอร์จะถามว่า</p>
            <p className={s.ask}>“{open.mentorAsks}”</p>

            <p className={s.label}>ผ่านสถานีนี้เมื่อ</p>
            <ul className={s.list}>
              {open.cleared.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>

            <p className={s.label}>สกิลที่ได้ฝึก</p>
            <div className={s.chips}>
              {open.skills.map((id) => {
                const skill = skillById(id);
                return skill ? (
                  <Link key={id} className={s.chip} href={`/shift-high/skills#${id}`}>
                    {skill.name}
                  </Link>
                ) : null;
              })}
            </div>

            <p className={s.label}>ยานของเรา</p>
            {signedIn ? (
              <>
                <button className={s.btn} disabled={pending || ship === open.n} onClick={() => place(open.n)}>
                  {ship === open.n ? "ยานเราอยู่ที่นี่" : "ยานเราอยู่ที่สถานีนี้"}
                </button>
                {error && <p className={s.error}>{error}</p>}
              </>
            ) : (
              <Link className={s.chip} href="/login?next=/shift-high/map">
                ล็อกอินเพื่อปักยานของทีม
              </Link>
            )}
          </>
        )}
      </aside>
    </>
  );
}
