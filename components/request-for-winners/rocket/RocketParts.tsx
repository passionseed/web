/**
 * A Saturn V drawn for Request for Winners, side on, on one shared grid
 * (100 wide, ROCKET_H tall) so the launch scene can move and drop each part:
 *
 *   tower       launch escape tower, jettisoned after stage 2 lights
 *   upper       command and service module, adapter, instrument unit and the
 *               third stage (S-IVB): what reaches orbit
 *   stage2      S-II with the tapered adapter to the third stage
 *   interstage  the ring between stage 1 and stage 2, dropped ~30 s after them
 *   stage1      S-IC: roll pattern, fins, F-1 engines
 *
 * Proportions follow the Apollo 11 vehicle drawings (S-IC 42 m, S-II 25 m,
 * S-IVB 18 m; 10.1 m and 6.6 m wide), scaled to the grid.
 */

export const ROCKET_W = 100;
export const ROCKET_H = 560;

export const PART = {
  tower: { y: 0, h: 42 },
  upper: { y: 42, h: 179 },
  stage2: { y: 221, h: 126 },
  interstage: { y: 347, h: 10 },
  stage1: { y: 357, h: 203 },
} as const;
export type RocketPart = keyof typeof PART;

/** Where each burning stage's exhaust leaves its bells (grid units). */
export const EXIT = {
  stage1: { y: 563, x0: 22.5, x1: 77.5 },
  stage2: { y: 359, x0: 33, x1: 67 },
  upper: { y: 233, x0: 44, x1: 56 },
} as const;

/** Right-hand edge of each part's silhouette, as a share of the grid width. */
export const EDGE = { upper: 66.75, stage2: 75.5, stage1: 75.5 } as const;

const INK = "#16181c";

function BodyShade({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stopColor="#b9b5ad" />
      <stop offset="0.2" stopColor="#fbfaf6" />
      <stop offset="0.55" stopColor="#f2efe8" />
      <stop offset="0.84" stopColor="#c4c0b7" />
      <stop offset="1" stopColor="#85827c" />
    </linearGradient>
  );
}

function InkShade({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stopColor="#3b3e45" />
      <stop offset="0.3" stopColor="#23262c" />
      <stop offset="1" stopColor="#07080a" />
    </linearGradient>
  );
}

function Bell({ cx, top, exit, mouth, neck, gradient }: { cx: number; top: number; exit: number; mouth: number; neck: number; gradient: string }) {
  return (
    <path
      d={`M${cx - neck / 2} ${top} C${cx - neck / 2} ${top + (exit - top) * 0.45} ${cx - mouth / 2} ${exit - 4} ${cx - mouth / 2} ${exit} L${cx + mouth / 2} ${exit} C${cx + mouth / 2} ${exit - 4} ${cx + neck / 2} ${top + (exit - top) * 0.45} ${cx + neck / 2} ${top} Z`}
      fill={`url(#${gradient})`}
    />
  );
}

function BellShade({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" x2="1">
      <stop offset="0" stopColor="#4d4034" />
      <stop offset="0.35" stopColor="#a78660" />
      <stop offset="0.6" stopColor="#7b6249" />
      <stop offset="1" stopColor="#2d241c" />
    </linearGradient>
  );
}

function box(part: RocketPart) {
  const { y, h } = PART[part];
  return { viewBox: `0 ${y} ${ROCKET_W} ${h}`, width: "100%", height: "100%", overflow: "visible" as const };
}

/** The escape tower: a lattice on the boost cover with its motor and canard on top. */
export function Tower() {
  return (
    <svg {...box("tower")} aria-hidden="true">
      <defs>
        <InkShade id="rk-tw" />
      </defs>
      <path d="M50 0 L48.6 5 L51.4 5 Z" fill={INK} />
      <rect x="47.6" y="5" width="4.8" height="15" rx="0.8" fill="url(#rk-tw)" />
      <path d="M47.6 20 L52.4 20 L53.5 23 L46.5 23 Z" fill={INK} />
      <path d="M47.5 23 L44.5 42 M52.5 23 L55.5 42 M47.5 23 L55.5 42 M52.5 23 L44.5 42 M46.5 32 H53.5" stroke={INK} strokeWidth="0.8" fill="none" />
    </svg>
  );
}

/** Command module under its boost cover, service module, adapter, instrument unit, and the third stage. */
export function Upper() {
  return (
    <svg {...box("upper")} aria-hidden="true">
      <defs>
        <BodyShade id="rk-up" />
        <InkShade id="rk-up-ink" />
        <BellShade id="rk-up-bell" />
      </defs>
      {/* J-2 of the third stage: hidden inside stage 2's adapter until stage 2 drops. */}
      <Bell cx={50} top={221} exit={233} mouth={12} neck={5} gradient="rk-up-bell" />
      {/* Boost protective cover over the command module. */}
      <path d="M44.5 42 L55.5 42 L60 60 L40 60 Z" fill="url(#rk-up)" />
      {/* Service module. */}
      <rect x="40" y="60" width="20" height="20" fill="url(#rk-up)" />
      <path d="M40 66 H60" stroke={INK} strokeWidth="0.5" opacity="0.35" />
      {/* Spacecraft adapter, widening to the third stage. */}
      <path d="M40 80 L60 80 L66.75 126 L33.25 126 Z" fill="url(#rk-up)" />
      {/* Instrument unit. */}
      <rect x="33.25" y="126" width="33.5" height="4" fill="#d9d5cc" />
      {/* Third stage (S-IVB), with its black aft roll pattern. */}
      <rect x="33.25" y="130" width="33.5" height="91" fill="url(#rk-up)" />
      <rect x="33.25" y="203" width="8.4" height="18" fill="url(#rk-up-ink)" />
      <rect x="50" y="203" width="8.4" height="18" fill="url(#rk-up-ink)" />
      <path d="M33.25 168 H66.75" stroke={INK} strokeWidth="0.5" opacity="0.25" />
    </svg>
  );
}

/** Stage 2 (S-II): the tapered adapter from the third stage, the long white tank, five J-2s underneath. */
export function StageTwo() {
  return (
    <svg {...box("stage2")} aria-hidden="true">
      <defs>
        <BodyShade id="rk-s2" />
        <BellShade id="rk-s2-bell" />
      </defs>
      {[38, 62, 50].map((cx) => (
        <Bell key={cx} cx={cx} top={347} exit={359} mouth={10} neck={4} gradient="rk-s2-bell" />
      ))}
      <path d="M33.25 221 L66.75 221 L75.5 241 L24.5 241 Z" fill="url(#rk-s2)" />
      <rect x="24.5" y="241" width="51" height="106" fill="url(#rk-s2)" />
      <path d="M24.5 241 H75.5 M24.5 296 H75.5" stroke={INK} strokeWidth="0.5" opacity="0.28" />
    </svg>
  );
}

/** The ring between stages 1 and 2, around stage 2's engines. */
export function Interstage() {
  return (
    <svg {...box("interstage")} aria-hidden="true">
      <defs>
        <BodyShade id="rk-is" />
      </defs>
      <rect x="24.5" y="347" width="51" height="10" fill="url(#rk-is)" />
      <path d="M24.5 347.5 H75.5" stroke={INK} strokeWidth="0.6" opacity="0.45" />
    </svg>
  );
}

/** Stage 1 (S-IC): roll pattern, the name down one quarter, fins on their fairings, F-1 engines. */
export function StageOne() {
  return (
    <svg {...box("stage1")} aria-hidden="true">
      <defs>
        <BodyShade id="rk-s1" />
        <InkShade id="rk-s1-ink" />
        <BellShade id="rk-s1-bell" />
      </defs>
      {/* Engines first, so the body covers their tops. Seen side on, three of the five show. */}
      <Bell cx={33} top={544} exit={563} mouth={20.5} neck={9} gradient="rk-s1-bell" />
      <Bell cx={67} top={544} exit={563} mouth={20.5} neck={9} gradient="rk-s1-bell" />
      <Bell cx={50} top={544} exit={563} mouth={21} neck={9} gradient="rk-s1-bell" />
      <rect x="24.5" y="357" width="51" height="189" fill="url(#rk-s1)" />
      {/* Upper roll pattern: short panels in alternate quarters. */}
      <rect x="37.25" y="357" width="12.75" height="22" fill="url(#rk-s1-ink)" />
      <rect x="62.75" y="357" width="12.75" height="22" fill="url(#rk-s1-ink)" />
      {/* Lower roll pattern, running down into the fin fairings. */}
      <rect x="24.5" y="496" width="12.75" height="50" fill="url(#rk-s1-ink)" />
      <rect x="50" y="496" width="12.75" height="50" fill="url(#rk-s1-ink)" />
      <text
        x="44"
        y="400"
        fill={INK}
        fontSize="8.5"
        fontFamily="var(--font-space-mono), monospace"
        letterSpacing="2.4"
        writingMode="vertical-rl"
        opacity="0.82"
      >
        SHIFT
      </text>
      <path d="M24.5 430 H75.5" stroke={INK} strokeWidth="0.5" opacity="0.22" />
      {/* Fins. */}
      <path d="M24.5 508 L2 546 V551 L24.5 546 Z" fill="url(#rk-s1-ink)" />
      <path d="M75.5 508 L98 546 V551 L75.5 546 Z" fill="url(#rk-s1-ink)" />
      {/* Thrust structure skirt. */}
      <rect x="25.5" y="542" width="49" height="4" fill="#2a2c31" />
    </svg>
  );
}

/**
 * Stage 1's F-1 exhaust: a short dark collar at the bells (the turbine
 * exhaust that shields the nozzle walls), then a white-hot core inside a long
 * orange plume with a ragged edge. Static shapes; the scene widens it with
 * altitude and gives it a cheap flicker.
 */
export function F1Plume() {
  return (
    <svg viewBox="0 0 100 200" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="rk-f1-outer" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ffd9a0" />
          <stop offset="0.16" stopColor="#ffb24a" />
          <stop offset="0.5" stopColor="#f2772c" />
          <stop offset="0.8" stopColor="rgba(196,72,38,0.55)" />
          <stop offset="1" stopColor="rgba(150,60,40,0)" />
        </linearGradient>
        <linearGradient id="rk-f1-core" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fffef6" />
          <stop offset="0.55" stopColor="#fff0c2" />
          <stop offset="1" stopColor="rgba(255,240,194,0)" />
        </linearGradient>
      </defs>
      <path
        d="M22 6 C17 30 12 52 13 74 C9 92 14 108 11 126 C14 146 20 160 24 176 C31 188 40 196 50 200 C60 196 69 188 76 176 C80 160 86 146 89 126 C86 108 91 92 87 74 C88 52 83 30 78 6 Z"
        fill="url(#rk-f1-outer)"
      />
      <path d="M31 8 C29 34 33 62 40 96 C43 108 47 116 50 120 C53 116 57 108 60 96 C67 62 71 34 69 8 Z" fill="url(#rk-f1-core)" />
      <path d="M22.5 0 H77.5 L76 8 C62 13 38 13 24 8 Z" fill="#2b2119" opacity="0.92" />
    </svg>
  );
}

/** A J-2's exhaust in thin air: almost colourless, a pale core inside a wide, faint skirt. */
export function J2Plume() {
  return (
    <svg viewBox="0 0 100 200" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="rk-j2-skirt" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="rgba(224,236,255,0.6)" />
          <stop offset="0.45" stopColor="rgba(176,206,255,0.26)" />
          <stop offset="1" stopColor="rgba(150,190,255,0)" />
        </linearGradient>
        <linearGradient id="rk-j2-core" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="rgba(220,236,255,0.75)" />
          <stop offset="1" stopColor="rgba(220,236,255,0)" />
        </linearGradient>
      </defs>
      <path d="M30 0 C20 46 9 104 2 200 L98 200 C91 104 80 46 70 0 Z" fill="url(#rk-j2-skirt)" />
      <path d="M41 0 C39 30 43 62 47 96 L53 96 C57 62 61 30 59 0 Z" fill="url(#rk-j2-core)" />
    </svg>
  );
}
