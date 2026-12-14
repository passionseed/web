/**
 * A three-stage rocket drawn for Request for Winners, in the proportions of a
 * Saturn V: escape tower and capsule (Demo Day), stage 2 (prepare for launch),
 * stage 1 (test viability) with fins and five engines. Every part is its own
 * SVG on one shared grid, 100 wide and ROCKET_H tall, so the launch scene can
 * move, burn and drop each stage on its own.
 */

export const ROCKET_W = 100;
export const ROCKET_H = 560;

/** Where each part sits on the shared grid (y and height, in grid units). */
export const PART = {
  capsule: { y: 0, h: 112 },
  stage2: { y: 112, h: 190 },
  stage1: { y: 302, h: 258 },
} as const;

const WHITE = "#f4f1ea";
const INK = "#16181c";

/** Light from the left: the cylinder shades toward its right edge. */
function BodyShade({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stopColor="#bdb9b1" />
      <stop offset="0.22" stopColor="#fbfaf6" />
      <stop offset="0.55" stopColor={WHITE} />
      <stop offset="0.82" stopColor="#c8c4bb" />
      <stop offset="1" stopColor="#8d8a84" />
    </linearGradient>
  );
}

/** The same shading for the black roll-pattern panels. */
function InkShade({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stopColor="#3a3d44" />
      <stop offset="0.3" stopColor="#24272d" />
      <stop offset="1" stopColor="#08090b" />
    </linearGradient>
  );
}

function partBox(part: keyof typeof PART) {
  const { y, h } = PART[part];
  return { viewBox: `0 ${y} ${ROCKET_W} ${h}`, width: "100%", height: "100%" };
}

/** Escape tower, capsule and the tapered adapter under it. */
export function Capsule() {
  return (
    <svg {...partBox("capsule")} aria-hidden="true" overflow="visible">
      <defs>
        <BodyShade id="rk-cap-body" />
        <InkShade id="rk-cap-ink" />
      </defs>
      {/* Tower: a thin lattice with a small motor at the top. */}
      <path d="M50 0 L48 8 L52 8 Z" fill={INK} />
      <rect x="47.5" y="8" width="5" height="10" fill="url(#rk-cap-ink)" />
      <path d="M48 18 L44 40 M52 18 L56 40 M48 18 L56 40 M52 18 L44 40" stroke={INK} strokeWidth="0.9" fill="none" />
      {/* Command module: the cone the crew rides home in. */}
      <path d="M44 40 L56 40 L64 64 L36 64 Z" fill="url(#rk-cap-ink)" />
      {/* Service module and the adapter that widens to the stage below. */}
      <rect x="36" y="64" width="28" height="14" fill="url(#rk-cap-body)" />
      <path d="M36 78 L64 78 L73 112 L27 112 Z" fill="url(#rk-cap-body)" />
      <path d="M36 78 L64 78" stroke={INK} strokeWidth="0.6" opacity="0.5" />
    </svg>
  );
}

/** Stage 2: a long white cylinder with a black band at the top and the interstage ring at the bottom. */
export function StageTwo() {
  return (
    <svg {...partBox("stage2")} aria-hidden="true" overflow="visible">
      <defs>
        <BodyShade id="rk-s2-body" />
        <InkShade id="rk-s2-ink" />
      </defs>
      <rect x="27" y="112" width="46" height="190" fill="url(#rk-s2-body)" />
      <rect x="27" y="112" width="46" height="16" fill="url(#rk-s2-ink)" />
      <rect x="27" y="196" width="46" height="4" fill="url(#rk-s2-ink)" />
      <rect x="27" y="288" width="46" height="14" fill="url(#rk-s2-ink)" />
      {/* Seam lines. */}
      <path d="M27 160 H73 M27 240 H73" stroke={INK} strokeWidth="0.5" opacity="0.25" />
    </svg>
  );
}

/** Stage 1: the roll pattern, the name down its side, four fins and five engine bells. */
export function StageOne() {
  return (
    <svg {...partBox("stage1")} aria-hidden="true" overflow="visible">
      <defs>
        <BodyShade id="rk-s1-body" />
        <InkShade id="rk-s1-ink" />
        <linearGradient id="rk-s1-bell" x1="0" x2="1">
          <stop offset="0" stopColor="#6d5a44" />
          <stop offset="0.4" stopColor="#b9946a" />
          <stop offset="1" stopColor="#3b3026" />
        </linearGradient>
      </defs>
      <rect x="27" y="302" width="46" height="208" fill="url(#rk-s1-body)" />
      {/* Roll pattern: black panels in alternate quarters, top and bottom. */}
      <rect x="27" y="302" width="11.5" height="46" fill="url(#rk-s1-ink)" />
      <rect x="50" y="302" width="11.5" height="46" fill="url(#rk-s1-ink)" />
      <rect x="38.5" y="452" width="11.5" height="58" fill="url(#rk-s1-ink)" />
      <rect x="61.5" y="452" width="11.5" height="58" fill="url(#rk-s1-ink)" />
      <text
        x="55"
        y="372"
        fill={INK}
        fontSize="9"
        fontFamily="var(--font-space-mono), monospace"
        letterSpacing="2"
        writingMode="vertical-rl"
        opacity="0.85"
      >
        SHIFT
      </text>
      {/* Fins. */}
      <path d="M27 486 L13 536 L27 528 Z" fill="url(#rk-s1-ink)" />
      <path d="M73 486 L87 536 L73 528 Z" fill="url(#rk-s1-ink)" />
      <path d="M47 500 L50 540 L53 500 Z" fill={INK} opacity="0.7" />
      {/* Thrust structure and engine bells. */}
      <rect x="29" y="510" width="42" height="16" fill="#2a2c31" />
      {[32, 41, 50, 59, 68].map((cx, i) => (
        <path
          key={cx}
          d={`M${cx - 3} 526 L${cx - 5.5} 556 L${cx + 5.5} 556 L${cx + 3} 526 Z`}
          fill="url(#rk-s1-bell)"
          opacity={i === 2 ? 0.9 : 1}
        />
      ))}
    </svg>
  );
}

/**
 * Exhaust: a hot white core inside a long orange-to-violet plume that frays
 * at its tail. A turbulence filter makes it flicker; `hot` picks stage 1's
 * orange or stage 2's cooler blue-white.
 */
export function Flame({ id, hot = true }: { id: string; hot?: boolean }) {
  const outer = hot
    ? ["#fff7e0", "#ffd27a", "#ff8a3d", "#e2457a", "rgba(120,80,220,0)"]
    : ["#ffffff", "#cfe6ff", "#7fb8ff", "#6a7bff", "rgba(80,90,255,0)"];
  return (
    <svg viewBox="0 0 100 300" width="100%" height="100%" aria-hidden="true" overflow="visible">
      <defs>
        <linearGradient id={`${id}-outer`} x1="0" x2="0" y1="0" y2="1">
          {outer.map((c, i) => (
            <stop key={i} offset={[0, 0.12, 0.38, 0.7, 1][i]} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={`${id}-core`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor={hot ? "#fff1c4" : "#e8f3ff"} />
          <stop offset="1" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
        <filter id={`${id}-fray`} x="-50%" y="-10%" width="200%" height="130%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035 0.09" numOctaves="2" seed="3">
            <animate attributeName="seed" values="1;6;2;8;3" dur="0.6s" repeatCount="indefinite" />
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" scale="14" />
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
      </defs>
      <g filter={`url(#${id}-fray)`}>
        <path d="M24 0 C10 70 2 160 22 300 L78 300 C98 160 90 70 76 0 Z" fill={`url(#${id}-outer)`} opacity="0.85" />
        <path d="M38 0 C32 40 34 100 44 170 L56 170 C66 100 68 40 62 0 Z" fill={`url(#${id}-core)`} />
      </g>
    </svg>
  );
}

/** The ring of fire where two stages part (the reference's halo at separation). */
export function SeparationRing() {
  return (
    <svg viewBox="-100 -40 200 80" width="100%" height="100%" aria-hidden="true" overflow="visible">
      <defs>
        <radialGradient id="rk-ring" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.45" stopColor="rgba(255,190,110,0)" />
          <stop offset="0.66" stopColor="#ffd27a" />
          <stop offset="0.78" stopColor="#ff8a3d" />
          <stop offset="0.92" stopColor="rgba(226,69,122,0.5)" />
          <stop offset="1" stopColor="rgba(120,80,220,0)" />
        </radialGradient>
      </defs>
      <ellipse cx="0" cy="0" rx="100" ry="34" fill="url(#rk-ring)" />
    </svg>
  );
}
