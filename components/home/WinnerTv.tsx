"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight } from "lucide-react";

import { HOME_GALLERY } from "@/lib/content/home";
import { winnerColor, winnerHref, winnerImage, type HomeWinner } from "@/lib/content/home-winners";

/** Long enough to read as changing channel, short enough not to wait for. */
const STATIC_MS = 180;

/**
 * The 8 prize teams on an old TV, one channel each. The static between
 * channels stays up until the next picture has loaded, so a slow phone sees a
 * TV tuning in and not an empty box. The keypad is a radio group: arrow keys
 * change channel.
 */
export function WinnerTv({ winners }: { winners: readonly HomeWinner[] }) {
  const [channel, setChannel] = useState(0);
  const [tuning, setTuning] = useState(false);
  const keys = useRef<(HTMLButtonElement | null)[]>([]);
  const request = useRef(0);
  const winner = winners[channel];

  useEffect(() => () => void (request.current = -1), []);

  const tune = async (next: number) => {
    if (next === channel && !tuning) return;
    const mine = ++request.current;
    setTuning(true);
    const picture = new Image();
    picture.src = winnerImage(winners[next]);
    // A picture that fails to load still ends the static: the caption and link carry on.
    await Promise.all([picture.decode().catch(() => {}), new Promise((done) => setTimeout(done, STATIC_MS))]);
    if (request.current !== mine) return;
    setChannel(next);
    setTuning(false);
  };

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (index + step + winners.length) % winners.length;
    keys.current[next]?.focus();
    void tune(next);
  };

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-center lg:gap-12">
      <div className="home-tv">
        <Link href={winnerHref(winner)} className="home-tv-screen" aria-label={`${HOME_GALLERY.open}: ${winner.project}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- already sized, and images are not optimized here */}
          <img src={winnerImage(winner)} width={880} height={495} alt="" loading="lazy" decoding="async" className="block h-full w-full object-cover" />
          {tuning && <span aria-hidden="true" className="home-tv-static" />}
        </Link>
        <div role="radiogroup" aria-label={HOME_GALLERY.keys} className="home-tv-keys">
          {winners.map((w, i) => (
            <button
              key={w.id}
              ref={(el) => {
                keys.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={i === channel}
              aria-label={`${w.prize}: ${w.project}`}
              tabIndex={i === channel ? 0 : -1}
              onClick={() => void tune(i)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className="home-tv-key"
            >
              {/* A light only on the element keys, where its colour means something. */}
              {w.prize.startsWith("รางวัลธาตุ") && (
                <span aria-hidden="true" className="home-tv-light" style={{ backgroundColor: winnerColor(w) }} />
              )}
              {w.key}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-5 min-h-[168px] lg:mt-0" aria-live="polite">
        <p className="text-[15px] font-semibold" style={{ color: winnerColor(winner) }}>
          {winner.prize}
        </p>
        <h3 className="mt-1 font-kodchasan text-2xl font-bold leading-snug lg:text-[32px]">{winner.project}</h3>
        <p className="mt-1 text-base leading-relaxed">{winner.what}</p>
        <p className="home-muted mt-1 text-[15px]">ทีม {winner.team}</p>
        <Link href={winnerHref(winner)} className="home-link mt-1">
          {HOME_GALLERY.open}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
