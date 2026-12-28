"use client";

import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { ArrowRight } from "lucide-react";

import { IntentLink } from "@/components/site/IntentLink";
import { HOME_HERO } from "@/lib/content/home";
import { winnerHref, winnerImage, type HomeWinner } from "@/lib/content/home-winners";

/** How far a certificate must be dragged before it leaves. */
const THROW_PX = 56;
/** Less movement than this is a tap. */
const TAP_PX = 6;
/** How each one lies in the pile, top first. */
const REST = [
  { x: -2, y: 1, r: -5 },
  { x: 3, y: -3, r: 4 },
  { x: 0, y: 3, r: -1.5 },
];

function Certificate({ line }: { line: string }) {
  return (
    <span className="home-cert">
      <span className="home-cert-title">{HOME_HERO.certificateTitle}</span>
      <span className="home-cert-small">{HOME_HERO.certificateLine}</span>
      <span className="home-cert-line">{line}</span>
      <svg viewBox="0 0 40 52" className="home-cert-seal" aria-hidden="true">
        <path d="M12 28 L8 51 L20 44 L32 51 L28 28 Z" fill="#b5483a" />
        <circle cx="20" cy="18" r="17" fill="#d9a53a" />
        <circle cx="20" cy="18" r="12.5" fill="none" stroke="#8a6214" strokeWidth="1.4" />
      </svg>
    </span>
  );
}

/**
 * The page's argument as a toy: a pile of certificates on top of something a
 * student team really built. Throw them off, by dragging or tapping, and the
 * project is underneath, with a link to its own page.
 */
export function CertificatePile({ winner }: { winner: HomeWinner }) {
  /** Which way each thrown certificate went, in order. */
  const [thrown, setThrown] = useState<number[]>([]);
  const drag = useRef<{ x: number; moved: number } | null>(null);
  /** The drag that just ended was a real one, so the click it may end in is not a tap. */
  const swiped = useRef(false);
  const top = useRef<HTMLSpanElement | null>(null);
  const total = HOME_HERO.certificates.length;
  const left = total - thrown.length;

  const throwTop = (direction: number) => {
    // It keeps the distance it was dragged and flies on from there.
    setThrown((t) => (t.length < total ? [...t, direction] : t));
  };

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    swiped.current = false;
    drag.current = { x: e.clientX, moved: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!drag.current || !top.current) return;
    drag.current.moved = e.clientX - drag.current.x;
    top.current.style.translate = `${drag.current.moved}px 0`;
  };
  const letGo = () => {
    drag.current = null;
    if (top.current) top.current.style.translate = "";
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    const { moved } = drag.current;
    swiped.current = Math.abs(moved) >= TAP_PX;
    if (Math.abs(moved) < THROW_PX) return letGo();
    drag.current = null;
    throwTop(Math.sign(moved));
  };
  const onClick = (e: MouseEvent) => {
    // detail is 0 for a keyboard press, which is never the end of a drag.
    if (swiped.current && e.detail > 0) return;
    throwTop(thrown.length % 2 === 0 ? 1 : -1);
  };

  return (
    <div className="mx-auto w-full max-w-[312px] lg:max-w-[440px]">
      <div className="relative">
        <div className="home-screen">
          {/* eslint-disable-next-line @next/next/no-img-element -- already sized, and images are not optimized here */}
          <img src={winnerImage(winner)} width={880} height={495} alt={`ผลงาน ${winner.project}`} className="block h-auto w-full" />
        </div>
        {HOME_HERO.certificates.map((line, i) => {
          const gone = thrown[i];
          const rest = REST[i % REST.length];
          return (
            <span
              key={line}
              ref={i === thrown.length ? top : undefined}
              aria-hidden="true"
              className="home-cert-slot"
              data-gone={gone !== undefined}
              style={{
                zIndex: total - i,
                transform:
                  gone === undefined
                    ? `translate(${rest.x}%, ${rest.y}%) rotate(${rest.r}deg)`
                    : `translate(${gone * 130}%, -46%) rotate(${gone * 38}deg)`,
              }}
            >
              <Certificate line={line} />
            </span>
          );
        })}
        {left > 0 && (
          <button
            type="button"
            className="absolute -inset-3 z-10 cursor-grab touch-pan-y rounded-lg active:cursor-grabbing"
            aria-label={`${HOME_HERO.hint} (เหลือ ${left} ใบ)`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={letGo}
            onClick={onClick}
          />
        )}
      </div>
      <p className="mt-4 flex min-h-11 items-center justify-center gap-2 text-center text-base" aria-live="polite">
        {left > 0 ? (
          <span className="pathlab-note">{HOME_HERO.hint}</span>
        ) : (
          <IntentLink href={winnerHref(winner)} className="home-link">
            {winner.project} · ทีม {winner.team}
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </IntentLink>
        )}
      </p>
    </div>
  );
}
