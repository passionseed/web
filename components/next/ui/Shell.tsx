"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { Person, World } from "@/lib/next/types";
import { liveProjectOf, ownerOf, personOf, stageOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { PLAYABLE, isIdle, turnOf, waitingFor } from "@/lib/next/world/waiting";
import { Avatar } from "./Avatar";
import { SayProvider } from "./useAct";
import { Sheet } from "./Sheet";

/** Where each person can go. Only places that work are in the list. */
function placesFor(me: Person): { href: string; label: string }[] {
  const town = { href: "/next", label: "ย่าน" };
  switch (me.role) {
    case "maker": return [town, { href: `/next/team/${me.teamId}`, label: "ทีม" }, { href: `/next/people/${me.id}`, label: "ผลงาน" }];
    case "partner": return [town, { href: "/next/partner", label: "ร้านของฉัน" }];
    case "mentor": return [town, { href: "/next/problems/check", label: "ตรวจ" }, { href: "/next/me", label: "ทีมที่ดูแล" }];
    case "parent": return [town, { href: "/next/parent", label: "ของลูก" }];
    case "visitor": return [town, { href: "/next/people", label: "ผลงาน" }];
  }
}

const within = (path: string, href: string) => (href === "/next" ? path === "/next" : path === href || path.startsWith(`${href}/`));

export function Shell({ children }: { children: ReactNode }) {
  const { world, me, ready } = useWorld();
  const path = usePathname() ?? "/next";
  const [choosing, setChoosing] = useState(false);
  return (
    <SayProvider>
      <div className="nx-root">
        {children}
        {ready && me && (
          <>
            <TurnBar world={world} me={me} path={path} />
            <nav className="nx-dock" aria-label="ไปที่อื่น">
              <div className="nx-dock__row">
                {placesFor(me).map((place) => (
                  <Link key={place.href} href={place.href} className="nx-dock__link" aria-current={within(path, place.href) ? "page" : undefined}>
                    {place.label}
                  </Link>
                ))}
                <button type="button" className="nx-dock__me" onClick={() => setChoosing(true)} aria-label={`ตอนนี้เป็น${me.nick} แตะเพื่อสลับคน`}>
                  <Avatar look={me.look} size={32} />
                  <span>สลับคน</span>
                </button>
              </div>
            </nav>
            <Sheet open={choosing} onOpenChange={setChoosing} title="สลับไปเป็นใคร">
              <PeopleList onPicked={() => setChoosing(false)} />
              <TownTools onDone={() => setChoosing(false)} />
            </Sheet>
          </>
        )}
      </div>
    </SayProvider>
  );
}

/** The one thing waiting: for you, or for the person whose turn it is. */
function TurnBar({ world, me, path }: { world: World; me: Person; path: string }) {
  const { become, act } = useWorld();
  const router = useRouter();
  const mine = waitingFor(world, me.id);
  const turn = turnOf(world);
  // Someone else's turn wins only when they're really held up and you aren't.
  const showMine = mine && (!turn || turn.personId === me.id || !isIdle(mine) || isIdle(turn.waiting));
  // A record or a story is for reading: only something that holds others up may interrupt it.
  const reading = /^\/next\/(people|proof)(\/|$)/.test(path);
  if (showMine && reading && isIdle(mine)) return null;
  if (showMine) {
    if (within(path, mine.href.split("#")[0])) return null;
    return (
      <div className="nx-turn" key={mine.id}>
        <div className="nx-turn__row">
          <p className="nx-turn__line">{mine.line}</p>
          <Link href={mine.href} className="nx-btn">{mine.button}</Link>
        </div>
      </div>
    );
  }
  // Someone is trying it for a few days and nobody has anything to do until then.
  const trying = !turn && !mine && liveProjectOf(world, "t-orange");
  if (trying && stageOf(world, trying) === "trying") {
    return (
      <div className="nx-turn" key={`wait-${world.now}`}>
        <div className="nx-turn__row">
          <p className="nx-turn__line">{ownerOf(world, trying)?.nick}กำลังลองใช้อยู่ พรุ่งนี้มาดูกันต่อ</p>
          <button type="button" className="nx-btn" onClick={() => { act("passDay", {}); router.push("/next"); }}>ข้ามไปพรุ่งนี้</button>
        </div>
      </div>
    );
  }
  if (!turn || turn.personId === me.id || reading) return null;
  const next = personOf(world, turn.personId)!;
  return (
    <div className="nx-turn" key={turn.waiting.id}>
      <div className="nx-turn__row">
        <Avatar look={next.look} size={40} />
        <p className="nx-turn__line">ถึงคิว{next.nick}: {turn.waiting.line}</p>
        <button type="button" className="nx-btn" onClick={() => { become(next.id); router.push(turn.waiting.href); window.scrollTo(0, 0); }}>
          สลับไป
        </button>
      </div>
    </div>
  );
}

const WHO: Record<string, string> = {
  nuan: "เจ้าของร้านก๋วยเตี๋ยว",
  mind: "คนทำ ทีมเรือส้ม",
  nan: "พี่เลี้ยง ตรวจทุกอย่างก่อนส่งต่อ",
  mae: "ผู้ปกครอง",
  prang: "มาจากมหาวิทยาลัยสมมติ",
};

/** Everyone you can be, and who has something waiting. */
export function PeopleList({ onPicked }: { onPicked?: () => void }) {
  const { world, me, become } = useWorld();
  const router = useRouter();
  const turn = turnOf(world);
  const extra = turn && !(PLAYABLE as readonly string[]).includes(turn.personId) ? [turn.personId] : [];
  return (
    <div className="nx-stack" style={{ gap: 8 }}>
      {[...PLAYABLE, ...extra].map((id, index) => {
        const person = personOf(world, id)!;
        const waiting = waitingFor(world, id);
        return (
          <button
            key={id}
            type="button"
            className="nx-choice nx-rise"
            style={{ "--i": index } as React.CSSProperties}
            aria-pressed={me?.id === id}
            onClick={() => { become(id); onPicked?.(); router.push("/next"); }}
          >
            <Avatar look={person.look} size={44} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontWeight: 600 }}>{person.nick}</span>
              <span className="nx-small" style={{ display: "block", opacity: 0.78 }}>{waiting?.line ?? WHO[id] ?? ""}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Plain preview controls: time, and starting over. */
function TownTools({ onDone }: { onDone: () => void }) {
  const { act, reset } = useWorld();
  const router = useRouter();
  const [sure, setSure] = useState(false);
  return (
    <div style={{ marginTop: 20 }}>
      <div className="nx-row">
        <button type="button" className="nx-btn nx-btn--quiet" style={{ flex: 1 }} onClick={() => { act("passDay", {}); onDone(); router.push("/next"); }}>
          ข้ามไปพรุ่งนี้
        </button>
        <button
          type="button"
          className="nx-btn nx-btn--quiet"
          style={{ flex: 1 }}
          onClick={() => {
            if (!sure) return setSure(true);
            reset();
            onDone();
            router.push("/next");
          }}
        >
          {sure ? "แน่ใจนะ เริ่มใหม่" : "เริ่มใหม่ทั้งหมด"}
        </button>
      </div>
      <p className="nx-small nx-soft" style={{ margin: "16px 0 0" }}>ทุกคนในนี้แต่งขึ้น สิ่งที่ทำจะอยู่แค่ในเครื่องนี้</p>
    </div>
  );
}
