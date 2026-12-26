"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/brand/Wordmark";
import { Avatar } from "@/components/next/ui/Avatar";
import { PeopleList } from "@/components/next/ui/Shell";
import { Sheet } from "@/components/next/ui/Sheet";
import type { World } from "@/lib/next/types";
import { thaiDay, timeOf } from "@/lib/next/world/dates";
import { newsOf } from "@/lib/next/world/scene";
import { personOf, placeOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { turnOf, waitingFor } from "@/lib/next/world/waiting";
import { GATE_Y, TOWN_H, spotOf } from "./art/layout";
import { PlaceSheet } from "./PlaceSheet";
import { useTown } from "./useTown";
import css from "./town.module.css";

const NEWS_MS = 4200;

/** The town from above: the first thing anyone sees, and the way into everything else. */
export function TownPage() {
  const { world, me, ready, act } = useWorld();
  const canvas = useRef<HTMLCanvasElement>(null);
  const turn = turnOf(world);
  const mine = me ? waitingFor(world, me.id) : undefined;
  const focus = (me ? (mine?.placeId ?? me.placeId) : undefined) ?? turn?.waiting.placeId ?? "noodles";
  const town = useTown(canvas, ready ? focus : undefined);
  const [openPlace, setOpenPlace] = useState<string | null>(null);
  const news = newsOf(world, me).filter((event) => !town.scene.places.find((item) => item.place.id === event.placeId)?.sign);
  const [turnOfNews, setTurnOfNews] = useState(0);

  useEffect(() => {
    if (news.length < 2) return;
    const timer = setInterval(() => setTurnOfNews((index) => index + 1), NEWS_MS);
    return () => clearInterval(timer);
  }, [news.length]);

  const saying = ready && !town.gateJustOpened && !town.gateMoving ? news[turnOfNews % Math.max(1, news.length)] : undefined;
  const at = (placeId: string) => {
    const spot = spotOf(placeOf(world, placeId)!, town.width);
    const half = 79;
    const middle = (spot.x + spot.w / 2) * town.zoom;
    return { left: Math.max(half + 8, Math.min(town.width * town.zoom - half - 8, middle)), top: (spot.y - 64) * town.zoom };
  };

  return (
    <div>
      <h1 className="sr-only">ย่านริมคลอง</h1>
      <header className={css.top}>
        <div className={css.topRow}>
          <span className={css.name}>
            <Wordmark className={css.wordmark} />
            <span className={css.sample}>โลกตัวอย่าง</span>
          </span>
          <span className={css.clock}>
            <span>{thaiDay(world.now)}</span>
            <span>{timeOf(world.now)}</span>
          </span>
          {ready && me && <button type="button" className={css.tomorrow} onClick={() => act("passDay", {})}>ข้ามไปพรุ่งนี้</button>}
        </div>
      </header>

      <div className={css.town} data-town style={{ height: TOWN_H * town.zoom }}>
        <canvas ref={canvas} className={css.canvas} width={town.width} height={TOWN_H} style={{ width: town.width * town.zoom, height: TOWN_H * town.zoom }} aria-hidden />
        {town.scene.places.map(({ place }) => {
          if (place.behindGate && !town.scene.gateOpen) return null;
          const spot = spotOf(place, town.width);
          return (
            <button
              key={place.id}
              type="button"
              className={css.place}
              aria-label={place.name}
              onClick={() => setOpenPlace(place.id)}
              style={{ left: spot.x * town.zoom, top: (spot.y - 58) * town.zoom, width: spot.w * town.zoom, height: 74 * town.zoom }}
            />
          );
        })}
        {!town.scene.gateOpen && (
          <button type="button" className={css.place} aria-label="ประตูน้ำ" onClick={() => setOpenPlace("gate")} style={{ left: 0, right: 0, top: (GATE_Y - 50) * town.zoom, width: "100%", height: 66 * town.zoom }} />
        )}
        {ready && town.scene.places.map(({ place, sign }) => sign && !(town.gateMoving && place.behindGate) && (
          <button key={sign.problemId} type="button" className={css.sign} style={at(place.id)} onClick={() => setOpenPlace(place.id)}>
            {sign.title}
          </button>
        ))}
        {saying?.placeId && <div key={saying.id} className={css.news} style={at(saying.placeId)}>{saying.line}</div>}
        {town.gateJustOpened && <GateNote world={world} top={(GATE_Y + 22) * town.zoom} onClose={town.closeGate} />}
      </div>

      {ready && me && town.news.length > 0 && !town.gateMoving && !town.gateJustOpened && (
        <section className={css.paper} aria-label="ข่าวในย่าน" key={town.news[0].id}>
          <h2>ข่าวในย่าน</h2>
          <ul>
            {town.news.map((item) => (
              <li key={item.id}><button type="button" onClick={() => { town.look(item.placeId); setOpenPlace(item.placeId); }}>{item.line}</button></li>
            ))}
          </ul>
          <button type="button" className={css.fold} onClick={town.closeNews}>พับเก็บ</button>
        </section>
      )}
      {ready && !me && <Arrive world={world} />}
      <PlaceSheet world={world} me={me} place={placeOf(world, openPlace ?? undefined)} onClose={() => setOpenPlace(null)} />
      <GateSheet open={openPlace === "gate"} onClose={() => setOpenPlace(null)} />
    </div>
  );
}

/** Nobody yet: one line about who is waiting, and one button. */
function Arrive({ world }: { world: World }) {
  const { become } = useWorld();
  const [choosing, setChoosing] = useState(false);
  const turn = turnOf(world);
  const first = personOf(world, turn?.personId ?? "nuan")!;
  return (
    <section className={css.arrive}>
      <div className={css.arriveIn}>
        <h1>ย่านที่วัยรุ่นทำของให้คนจริงใช้</h1>
        <p style={{ margin: "-10px 0 18px" }}>ใครมีเรื่องกวนใจก็เล่าไว้ ทีมวัยรุ่นจะไปดู แล้วทำของมาให้ลอง</p>
        <div className="nx-stack" style={{ gap: 0 }}>
          <button type="button" className="nx-btn nx-btn--wide" onClick={() => become(first.id)}>
            <Avatar look={first.look} size={32} />
            เริ่มจาก{first.nick}
          </button>
          <button type="button" className="nx-btn nx-btn--plain nx-btn--wide" onClick={() => setChoosing(true)}>เลือกเป็นคนอื่น</button>
        </div>
        <p className="nx-small nx-soft" style={{ margin: "4px 0 0", textAlign: "center" }}>ทุกคนในนี้แต่งขึ้น และคุณเล่นเป็นใครก็ได้</p>
      </div>
      <Sheet open={choosing} onOpenChange={setChoosing} title="เลือกเป็นใคร"><PeopleList onPicked={() => setChoosing(false)} /></Sheet>
    </section>
  );
}

/** What opened, and the decision that opened it. */
function GateNote({ world, top, onClose }: { world: World; top: number; onClose: () => void }) {
  const event = [...world.events].reverse().find((item) => item.kind === "gateOpened" && item.teamId === "t-orange") ?? [...world.events].reverse().find((item) => item.kind === "gateOpened");
  if (!event) return null;
  const project = world.projects.find((item) => item.id === event.projectId);
  const decision = project?.decisions.at(-1);
  const problem = world.problems.find((item) => item.id === event.problemId);
  return (
    <section className={css.gate} style={{ top }} role="status">
      <h2>{event.line}</h2>
      <p>{decision ? `เพราะ${personOf(world, decision.byId)?.nick}บอกว่า “${decision.why}”` : ""}</p>
      <div className="nx-stack" style={{ gap: 4 }}>
        {problem && <Link href={`/next/problems/${problem.id}`} className="nx-btn nx-btn--ink" onClick={onClose}>ไปดูว่าใครรออยู่</Link>}
        <button type="button" className="nx-btn nx-btn--plain" onClick={onClose}>ดูย่านต่อ</button>
      </div>
    </section>
  );
}

function GateSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onOpenChange={(next) => { if (!next) onClose(); }} title="ประตูน้ำยังปิดอยู่">
      <p style={{ margin: "0 0 20px" }}>ข้างในมีเรื่องที่ยากกว่านี้รออยู่ ประตูจะเปิดเองเมื่อมีคนใช้ของที่ทีมทำ แล้วตัดสินใจว่าจะไปต่อหรือหยุด</p>
      <button type="button" className="nx-btn nx-btn--quiet nx-btn--wide" onClick={onClose}>โอเค</button>
    </Sheet>
  );
}
