"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import QRCode from "qrcode";
import { createClient } from "@/utils/supabase/client";
import {
  LIVE_CHANNEL,
  QUESTIONS,
  REACTIONS,
  cleanText,
  isBlocked,
  wordKey,
  type LiveState,
  type ReactMsg,
  type WordMsg,
} from "@/lib/live/room";

// Projector view. Keys: ← → question, O open/close answers, Q show/hide QR,
// C clear this question. Click a word to hide it.

const STORE = "elemental-live-screen-v1";
const JOIN_URL = "passionseed.org/live";
const PAL = ["#38c9c2", "#ffd067", "#ec6424", "#9d7bff", "#8fd16a", "#ff8fb1", "#f3efe6", "#6fb7ff"];

type Saved = { round: number; open: boolean; words: Record<number, WordMsg[]>; hidden: Record<number, string[]> };
type Float = { id: number; e: string; nick: string; x: number };
type Placed = { key: string; text: string; n: number; size: number; x: number; y: number; color: string };

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function layout(items: { key: string; text: string; n: number }[], W: number, H: number): Placed[] {
  if (!items.length || W < 10) return [];
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return [];
  const max = items[0].n;
  const min = items[items.length - 1].n;
  const big = Math.min(150, Math.max(70, W / 9));
  const small = 30;
  const rects: { x: number; y: number; w: number; h: number }[] = [];
  const out: Placed[] = [];
  for (const it of items) {
    const r = max === min ? 1 : (it.n - min) / (max - min);
    let size = Math.round(small + Math.sqrt(r) * (big - small));
    if (items.length === 1) size = big;
    for (let attempt = 0; attempt < 4; attempt++) {
      ctx.font = `700 ${size}px system-ui, sans-serif`;
      const w = ctx.measureText(it.text).width + size * 0.35;
      const h = size * 1.15;
      let placed = false;
      const seed = hash(it.key) % 360;
      for (let t = 0; t < 2400; t++) {
        const a = seed + t * 0.35;
        const rad = t * 1.2;
        const cx = W / 2 + Math.cos(a) * rad * 1.6;
        const cy = H / 2 + Math.sin(a) * rad * 0.9;
        const x = cx - w / 2;
        const y = cy - h / 2;
        if (x < 0 || y < 0 || x + w > W || y + h > H) continue;
        const hit = rects.some((q) => x < q.x + q.w && x + w > q.x && y < q.y + q.h && y + h > q.y);
        if (hit) continue;
        rects.push({ x, y, w, h });
        out.push({ ...it, size, x: cx, y: cy, color: PAL[hash(it.key) % PAL.length] });
        placed = true;
        break;
      }
      if (placed) break;
      size = Math.max(18, Math.round(size * 0.7));
    }
  }
  return out;
}

export default function LiveScreen() {
  const [round, setRound] = useState(0);
  const [open, setOpen] = useState(true);
  const [words, setWords] = useState<Record<number, WordMsg[]>>({});
  const [hidden, setHidden] = useState<Record<number, string[]>>({});
  const [people, setPeople] = useState<string[]>([]);
  const [floats, setFloats] = useState<Float[]>([]);
  const [showQr, setShowQr] = useState(true);
  const [qr, setQr] = useState("");
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [loaded, setLoaded] = useState(false);
  const chan = useRef<RealtimeChannel | null>(null);
  const stateRef = useRef<LiveState>({ prompt: QUESTIONS[0], open: true, round: 0 });
  const box = useRef<HTMLDivElement>(null);
  const fid = useRef(0);

  // restore
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(STORE) || "null") as Saved | null;
      if (s) {
        setRound(s.round);
        setOpen(s.open);
        setWords(s.words || {});
        setHidden(s.hidden || {});
      }
    } catch {}
    setLoaded(true);
    QRCode.toDataURL(`https://${JOIN_URL}`, { margin: 1, width: 360, color: { dark: "#0d0f12", light: "#f3efe6" } }).then(setQr);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(STORE, JSON.stringify({ round, open, words, hidden }));
  }, [loaded, round, open, words, hidden]);

  const pushState = useCallback(() => {
    chan.current?.send({ type: "broadcast", event: "state", payload: stateRef.current });
  }, []);

  useEffect(() => {
    stateRef.current = { prompt: QUESTIONS[round], open, round };
    pushState();
  }, [round, open, pushState]);

  // realtime
  useEffect(() => {
    const supabase = createClient();
    const ch = supabase.channel(LIVE_CHANNEL, {
      config: { broadcast: { self: false }, presence: { key: "screen" } },
    });
    ch.on("broadcast", { event: "hello" }, () => pushState());
    ch.on("broadcast", { event: "word" }, ({ payload }) => {
      const m = payload as WordMsg;
      const text = cleanText(String(m.text || ""));
      if (!text || isBlocked(text) || typeof m.round !== "number") return;
      const nick = cleanText(String(m.nick || ""), 20);
      if (isBlocked(nick)) return;
      if (m.round !== stateRef.current.round || !stateRef.current.open) return;
      setWords((w) => {
        const list = w[m.round] || [];
        if (list.some((x) => x.id === m.id)) return w;
        return { ...w, [m.round]: [...list, { ...m, text, nick }] };
      });
    });
    ch.on("broadcast", { event: "react" }, ({ payload }) => {
      const m = payload as ReactMsg;
      if (!(REACTIONS as readonly string[]).includes(m.e)) return;
      const id = ++fid.current;
      const nick = isBlocked(String(m.nick || "")) ? "" : cleanText(String(m.nick || ""), 20);
      setFloats((f) => [...f.slice(-40), { id, e: m.e, nick, x: 4 + Math.random() * 92 }]);
      setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 4200);
    });
    ch.on("presence", { event: "sync" }, () => {
      const st = ch.presenceState<{ nick?: string }>();
      const names: string[] = [];
      for (const [k, metas] of Object.entries(st)) {
        if (k === "screen") continue;
        const n = metas[0]?.nick;
        if (n) names.push(n);
      }
      setPeople(names);
    });
    ch.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        ch.track({ screen: true });
        pushState();
      }
    });
    chan.current = ch;
    return () => {
      chan.current = null;
      supabase.removeChannel(ch);
    };
  }, [pushState]);

  // keys
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setRound((r) => Math.min(QUESTIONS.length - 1, r + 1));
      else if (e.key === "ArrowLeft") setRound((r) => Math.max(0, r - 1));
      else if (e.key === "o" || e.key === "O") setOpen((o) => !o);
      else if (e.key === "q" || e.key === "Q") setShowQr((s) => !s);
      else if ((e.key === "c" || e.key === "C") && confirm("ล้างคำตอบของคำถามนี้?")) {
        setWords((w) => ({ ...w, [round]: [] }));
        setHidden((h) => ({ ...h, [round]: [] }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [round]);

  // size
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const list = words[round] || [];
  const hide = hidden[round] || [];
  const placed = useMemo(() => {
    const counts = new Map<string, { key: string; text: string; n: number }>();
    for (const w of list) {
      const k = wordKey(w.text);
      if (hide.includes(k)) continue;
      const c = counts.get(k);
      if (c) c.n++;
      else counts.set(k, { key: k, text: w.text, n: 1 });
    }
    const items = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 80);
    return layout(items, size.w, size.h);
  }, [list, hide, size]);

  const shown = list.filter((w) => !hide.includes(wordKey(w.text)));

  return (
    <main className="relative flex h-dvh flex-col overflow-hidden bg-[#0d0f12] px-12 py-8 text-[#f3efe6]">
      <style>{`
        @keyframes rise { 0%{transform:translateY(0) scale(.6);opacity:0} 10%{opacity:1;transform:translateY(-8vh) scale(1)} 100%{transform:translateY(-85vh) scale(1.1);opacity:0} }
        @keyframes pop { 0%{transform:translate(-50%,-50%) scale(.2);opacity:0} 100%{transform:translate(-50%,-50%) scale(1);opacity:1} }
      `}</style>

      <header className="flex items-start justify-between gap-8">
        <div>
          <p className="text-xl text-[#9a958a]">
            คำถาม {round + 1}/{QUESTIONS.length} {open ? "" : "· ปิดรับแล้ว"}
          </p>
          <h1 className="mt-1 text-6xl font-bold leading-tight">{QUESTIONS[round]}</h1>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-6xl font-bold tabular-nums text-[#ffd067]">{people.length}</p>
          <p className="text-xl text-[#9a958a]">คนอยู่ในห้อง · {shown.length} คำตอบ</p>
        </div>
      </header>

      <div ref={box} className="relative mt-6 flex-1">
        {placed.length === 0 && (
          <p className="absolute inset-0 flex items-center justify-center text-4xl text-[#4a4d55]">
            รอคำตอบแรก…
          </p>
        )}
        {placed.map((p) => (
          <button
            key={p.key}
            title="คลิกเพื่อซ่อน"
            onClick={() => setHidden((h) => ({ ...h, [round]: [...(h[round] || []), p.key] }))}
            className="absolute whitespace-nowrap font-bold leading-none transition-all duration-500 hover:line-through"
            style={{
              left: p.x,
              top: p.y,
              fontSize: p.size,
              color: p.color,
              transform: "translate(-50%,-50%)",
              animation: "pop .45s cubic-bezier(.2,1.4,.4,1)",
              fontFamily: "system-ui, sans-serif",
            }}
          >
            {p.text}
          </button>
        ))}
      </div>

      <footer className="mt-4 flex items-end justify-between gap-6">
        <div className="min-w-0 flex-1 overflow-hidden whitespace-nowrap text-xl text-[#9a958a]">
          {shown.slice(-8).reverse().map((w) => (
            <span key={w.id} className="mr-6">
              <b className="text-[#f3efe6]">{w.nick}</b>: {w.text}
            </span>
          ))}
        </div>
        <p className="shrink-0 text-2xl">
          <span className="text-[#9a958a]">เข้าที่ </span>
          <b>{JOIN_URL}</b>
        </p>
      </footer>

      {showQr && qr && (
        <div className="absolute bottom-24 right-12 rounded-2xl bg-[#f3efe6] p-3 shadow-2xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={JOIN_URL} width={220} height={220} />
        </div>
      )}

      <div className="pointer-events-none absolute inset-0">
        {floats.map((f) => (
          <div
            key={f.id}
            className="absolute bottom-0 flex flex-col items-center"
            style={{ left: `${f.x}%`, animation: "rise 4.2s ease-out forwards" }}
          >
            <span className="text-6xl">{f.e}</span>
            {f.nick && <span className="mt-1 rounded bg-black/50 px-2 text-base">{f.nick}</span>}
          </div>
        ))}
      </div>
    </main>
  );
}
