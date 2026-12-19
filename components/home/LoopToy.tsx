"use client";

import { useState } from "react";
import { Check } from "lucide-react";

import { Phrases } from "@/components/about/Phrases";
import { PixelFace } from "@/components/about/PixelFace";
import { HOME_LOOP } from "@/lib/content/home";

const PENCIL = "#3a3843";
const INK_BLUE = "#0078bf";
const RED = "#d81b5c";
const TESTERS = ["#7a3b1d", "#17151c", "#0078bf"];
const LAST = HOME_LOOP.steps.length - 1;
const { app } = HOME_LOOP;

const hand = { fontFamily: "var(--font-iannnnn-cow), sans-serif" };
const type = { fontFamily: "var(--font-bai-jamjuree), sans-serif" };

/** The sketch: a phone sketched in pencil, its start button lost at the very bottom. */
function Sketch({ circled }: { circled: boolean }) {
  return (
    <g>
      <g fill="none" stroke={PENCIL} strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 10 C14 5 17 3 22 3.4 L106 2.6 C112 3 114 6 114.2 11 L115.4 206 C115 212 112 214 107 213.8 L21 214.6 C16 214 14 211 13.8 206 Z" strokeWidth="2.4" />
        <path d="M16 12 C15.6 7 19 5 24 5.2 L104 4.4 C110 5 112 8 112.2 12 L113.4 204" strokeWidth="0.9" opacity="0.6" />
        <rect x="27" y="58" width="74" height="52" strokeWidth="1.6" strokeDasharray="4 3" />
        <path d="M29 60 L99 108 M99 60 L29 108" strokeWidth="1.1" opacity="0.5" />
        <path d="M28 126 q14 -3 28 0 t32 0 M28 137 q10 -2 22 0 t22 0 M28 148 q12 -2 26 0 t16 0" strokeWidth="1.2" opacity="0.8" />
      </g>
      <text x="64" y="36" textAnchor="middle" fontSize="17" fill={PENCIL} transform="rotate(-2 64 36)" style={hand}>
        {app.title}
      </text>
      <text x="29" y="164" fontSize="8.5" fill={PENCIL} style={hand}>
        {app.time} {app.pill}
      </text>
      <rect x="48" y="186" width="32" height="14" rx="3" fill="none" stroke={PENCIL} strokeWidth="1.2" />
      <text x="64" y="196.5" textAnchor="middle" fontSize="9" fill={PENCIL} style={hand}>
        {app.button}
      </text>
      {circled && (
        <path className="home-pen" pathLength={100} d="M82 182 C94 190 88 205 64 205.5 C42 206 34 197 40 188 C46 179 70 177 86 183" fill="none" stroke={RED} strokeWidth="2.6" strokeLinecap="round" />
      )}
    </g>
  );
}

/** Fixed: drawn straight, the type bigger, the button moved up where thumbs look first. */
function Straight() {
  return (
    <g>
      <rect x="14" y="3" width="100" height="211" rx="12" fill="#fff" stroke={PENCIL} strokeWidth="2.2" />
      <text x="64" y="34" textAnchor="middle" fontSize="16" fontWeight="700" fill={PENCIL} style={type}>
        {app.title}
      </text>
      <rect x="25" y="48" width="78" height="30" rx="6" fill={INK_BLUE} />
      <text x="64" y="68.5" textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff" style={type}>
        {app.button}
      </text>
      <text x="26" y="106" fontSize="17" fontWeight="700" fill={PENCIL} style={type}>
        {app.time}
      </text>
      <text x="26" y="122" fontSize="11" fill={PENCIL} style={type}>
        {app.pill}
      </text>
      <rect x="25" y="136" width="78" height="26" rx="5" fill="none" stroke={PENCIL} strokeWidth="1.2" strokeDasharray="4 3" />
      <rect x="25" y="170" width="78" height="26" rx="5" fill="none" stroke={PENCIL} strokeWidth="1.2" strokeDasharray="4 3" />
    </g>
  );
}

/** Demo Day: the same screen as a working app, with a dose ticked off. */
function Finished() {
  return (
    <g>
      <rect x="14" y="3" width="100" height="211" rx="14" fill="#17151c" />
      <rect x="19" y="8" width="90" height="201" rx="10" fill="#fdf6e6" />
      <path d="M19 18 a10 10 0 0 1 10 -10 H99 a10 10 0 0 1 10 10 V48 H19 Z" fill={INK_BLUE} />
      <text x="64" y="35" textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff" style={type}>
        {app.title}
      </text>
      <rect x="26" y="57" width="76" height="66" rx="8" fill="#fff" />
      <text x="64" y="83" textAnchor="middle" fontSize="21" fontWeight="700" fill="#17151c" style={type}>
        {app.time}
      </text>
      <text x="64" y="97" textAnchor="middle" fontSize="10" fill="#17151c" style={type}>
        {app.pill}
      </text>
      <g transform="translate(48 103)">
        <rect width="32" height="13" rx="6.5" fill="#ff6c2f" />
        <rect x="16" width="16" height="13" rx="6.5" fill="#f2ead9" />
      </g>
      <rect x="26" y="131" width="76" height="30" rx="8" fill="#1f8a4c" />
      <text x="64" y="151" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff" style={type}>
        {app.done}
      </text>
      <g fill="#17151c" opacity="0.14">
        <rect x="26" y="172" width="76" height="9" rx="4.5" />
        <rect x="26" y="187" width="52" height="9" rx="4.5" />
      </g>
    </g>
  );
}

function Screen({ step }: { step: number }) {
  if (step === LAST) return <Finished />;
  if (step === LAST - 1) return <Straight />;
  return <Sketch circled={step === 1} />;
}

/**
 * What a month in SHIFT High is, with no paragraph: show it to people, hear
 * what breaks, fix it, show it again. Each press is one time round, and the
 * same app goes from a pencil sketch to something on a stage.
 */
export function LoopToy() {
  const [step, setStep] = useState(0);
  const fixed = HOME_LOOP.feedback.slice(0, step).flat();

  return (
    <div className="mx-auto w-full max-w-[560px]">
      <ol className="home-steps" aria-label={HOME_LOOP.steps.join(", ")}>
        {HOME_LOOP.steps.map((label, i) => (
          <li key={label} data-on={i <= step} aria-current={i === step ? "step" : undefined}>
            {label}
          </li>
        ))}
      </ol>
      <div className="home-sheet">
        <span className="home-sheet-tag">{HOME_LOOP.example}</span>
        <svg viewBox="8 -2 112 222" role="img" aria-label={app.title} className="h-full w-auto shrink-0">
          <g key={step} className="home-swap">
            <Screen step={step} />
          </g>
        </svg>
        <div className="flex min-w-0 flex-1 flex-col justify-end gap-3" aria-live="polite">
          {step === 0 && <p className="text-base font-semibold text-[#5d564b]">{HOME_LOOP.untested}</p>}
          {step === LAST && <p className="home-stamp">DEMO DAY</p>}
          <ul className="flex flex-wrap gap-2">
            {HOME_LOOP.feedback[step].map((line, i) => (
              <li key={line} className="home-sticky" data-second={i === 1}>
                <Phrases text={line} />
              </li>
            ))}
          </ul>
          {step > 1 && step < LAST && (
            <ul className="home-fixed">
              {fixed.map((line) => (
                <li key={line}>
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <s>{line.replace("|", "")}</s>
                </li>
              ))}
            </ul>
          )}
          {/* The people it gets shown to: they were here all along. */}
          <div className="flex gap-2" aria-hidden="true">
            {TESTERS.map((ink, i) => (
              <PixelFace key={ink} ink={ink} shirt={TESTERS[(i + 1) % TESTERS.length]} variant={i} size={40} />
            ))}
          </div>
        </div>
      </div>
      <div className="mt-5 flex justify-center">
        <button type="button" className="shift-button" onClick={() => setStep((s) => (s === LAST ? 0 : s + 1))}>
          <span>{HOME_LOOP.buttons[step]}</span>
        </button>
      </div>
    </div>
  );
}
