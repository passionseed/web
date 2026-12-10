"use client";

import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/client";
import {
  LIVE_CHANNEL,
  REACTIONS,
  cleanText,
  isBlocked,
  type LiveState,
} from "@/lib/live/room";

const NICK_KEY = "elemental-live-nick";

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export default function LivePage() {
  const [nick, setNick] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [nickDraft, setNickDraft] = useState("");
  const [state, setState] = useState<LiveState | null>(null);
  const [sent, setSent] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [connected, setConnected] = useState(false);
  const chan = useRef<RealtimeChannel | null>(null);
  const lastSend = useRef(0);
  const lastReact = useRef(0);

  useEffect(() => {
    const saved = localStorage.getItem(NICK_KEY);
    if (saved) setNick(saved);
  }, []);

  useEffect(() => {
    if (!nick) return;
    const supabase = createClient();
    const me = uid();
    const ch = supabase.channel(LIVE_CHANNEL, {
      config: { broadcast: { self: false }, presence: { key: me } },
    });
    ch.on("broadcast", { event: "state" }, ({ payload }) => {
      setState((prev) => {
        const next = payload as LiveState;
        if (prev && prev.round !== next.round) setSent([]);
        return next;
      });
    });
    ch.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        setConnected(true);
        await ch.track({ nick });
        ch.send({ type: "broadcast", event: "hello", payload: {} });
      } else if (status === "CLOSED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        setConnected(false);
      }
    });
    chan.current = ch;
    return () => {
      chan.current = null;
      supabase.removeChannel(ch);
    };
  }, [nick]);

  function join(e: React.FormEvent) {
    e.preventDefault();
    const n = cleanText(nickDraft, 20);
    if (!n) return;
    if (isBlocked(n)) {
      setNote("ลองชื่ออื่นนะ");
      return;
    }
    localStorage.setItem(NICK_KEY, n);
    setNote("");
    setNick(n);
  }

  function send(e: React.FormEvent) {
    e.preventDefault();
    const t = cleanText(draft);
    if (!t || !chan.current || !state?.open) return;
    if (isBlocked(t)) {
      setNote("คำนี้ขึ้นจอไม่ได้ ลองคำอื่นนะ");
      return;
    }
    const now = Date.now();
    if (now - lastSend.current < 2500) {
      setNote("รอแป๊บนึง แล้วส่งอีกได้");
      return;
    }
    if (sent.length >= 3) {
      setNote("ส่งได้ 3 คำต่อคำถาม");
      return;
    }
    lastSend.current = now;
    chan.current.send({
      type: "broadcast",
      event: "word",
      payload: { id: uid(), nick, text: t, round: state.round },
    });
    setSent((s) => [...s, t]);
    setDraft("");
    setNote("");
  }

  function react(e: string) {
    if (!chan.current) return;
    const now = Date.now();
    if (now - lastReact.current < 600) return;
    lastReact.current = now;
    chan.current.send({ type: "broadcast", event: "react", payload: { nick, e } });
    if (navigator.vibrate) navigator.vibrate(15);
  }

  if (!nick) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
        <p className="text-sm text-[#9a958a]">Elemental Hackathon · คืนนี้</p>
        <h1 className="mt-2 text-4xl font-bold leading-tight">ใส่ชื่อเล่นของคุณ</h1>
        <form onSubmit={join} className="mt-8 flex flex-col gap-3">
          <input
            autoFocus
            value={nickDraft}
            onChange={(e) => setNickDraft(e.target.value)}
            maxLength={20}
            placeholder="ชื่อเล่น"
            className="rounded-xl border border-[#2a2d33] bg-[#16191e] px-4 py-4 text-xl outline-none focus:border-[#ffd067]"
          />
          <button className="rounded-xl bg-[#ffd067] py-4 text-xl font-bold text-[#0d0f12] active:scale-[.98]">
            เข้าร่วม
          </button>
          {note && <p className="text-[#ec6424]">{note}</p>}
        </form>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-6 pt-8">
      <div className="flex items-center justify-between text-sm text-[#9a958a]">
        <span>
          สวัสดี <b className="text-[#f3efe6]">{nick}</b>
        </span>
        <button
          className="underline"
          onClick={() => {
            localStorage.removeItem(NICK_KEY);
            setNick(null);
            setNickDraft(nick);
          }}
        >
          เปลี่ยนชื่อ
        </button>
      </div>

      <section className="mt-8 flex-1">
        {!connected || !state ? (
          <p className="text-2xl text-[#9a958a]">กำลังเชื่อมต่อกับจอ…</p>
        ) : (
          <>
            <h1 className="text-3xl font-bold leading-snug">{state.prompt}</h1>
            {state.open ? (
              <form onSubmit={send} className="mt-6 flex flex-col gap-3">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={28}
                  placeholder="พิมพ์สั้น ๆ 1 ถึง 3 คำ"
                  className="rounded-xl border border-[#2a2d33] bg-[#16191e] px-4 py-4 text-xl outline-none focus:border-[#38c9c2]"
                  disabled={sent.length >= 3}
                />
                <button
                  disabled={sent.length >= 3 || !draft.trim()}
                  className="rounded-xl bg-[#38c9c2] py-4 text-xl font-bold text-[#0d0f12] disabled:opacity-40 active:scale-[.98]"
                >
                  ส่งขึ้นจอ
                </button>
              </form>
            ) : (
              <p className="mt-6 text-xl text-[#9a958a]">ปิดรับคำตอบแล้ว ดูบนจอได้เลย</p>
            )}
            {note && <p className="mt-3 text-[#ec6424]">{note}</p>}
            {sent.length > 0 && (
              <div className="mt-6">
                <p className="text-sm text-[#9a958a]">ส่งแล้ว ({sent.length}/3)</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {sent.map((s, i) => (
                    <span key={i} className="rounded-full bg-[#16191e] px-3 py-1 text-[#f3efe6]">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <section className="mt-8">
        <p className="mb-2 text-sm text-[#9a958a]">กดส่งอีโมจิขึ้นจอ</p>
        <div className="grid grid-cols-4 gap-2">
          {REACTIONS.map((e) => (
            <button
              key={e}
              onClick={() => react(e)}
              className="rounded-xl bg-[#16191e] py-4 text-3xl active:scale-90 transition-transform"
            >
              {e}
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
