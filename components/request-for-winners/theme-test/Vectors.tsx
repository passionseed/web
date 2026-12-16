import styles from "./theme.module.css";

/**
 * The drawings in the detail cards. They use the first screen's own things: the dark rocket with red
 * fins, the rainbow beam, the red planet with its white atmosphere, and a trophy for the win.
 * All decoration: every one is hidden from screen readers, and none carries a fact.
 */

const RAINBOW = ["#9a5cff", "#4d8dff", "#2ee6e6", "#46f07a", "#ffe94d", "#ff9a3d", "#ff3d5a"];

function RainbowStops() {
  return (
    <>
      {RAINBOW.map((c, i) => (
        <stop key={c} offset={i / (RAINBOW.length - 1)} stopColor={c} />
      ))}
    </>
  );
}

/** A trophy, cup at (0,0) to (28,36). */
function Trophy() {
  return (
    <g strokeLinejoin="round">
      <path d="M2 4 H-3 C -3 12, 1 16, 6 16 M26 4 H31 C 31 12, 27 16, 22 16" fill="none" stroke="#ffd34d" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M2 0 H26 V9 C 26 18, 21 23, 14 23 C 7 23, 2 18, 2 9 Z" fill="#ffd34d" />
      <path d="M17 0 H26 V9 C 26 18, 21 23, 14 23 C 20 20, 18 9, 17 0 Z" fill="#e8a11a" />
      <path d="M11.5 23 H16.5 V29 H11.5 Z" fill="#e8a11a" />
      <path d="M6 29 H22 L24 36 H4 Z" fill="#ffd34d" />
      <path d="M14 5.5 L15.6 9.2 L19.6 9.6 L16.6 12.2 L17.5 16.1 L14 14 L10.5 16.1 L11.4 12.2 L8.4 9.6 L12.4 9.2 Z" fill="#fff6d6" />
    </g>
  );
}

/** A project on a screen, in the trophy's place, for the page that says nothing about winning. */
function ProjectMark() {
  return (
    <g>
      <rect x="0" y="6" width="28" height="22" rx="4" fill="#0b1240" stroke="#fff" strokeWidth="1.4" />
      <path d="M0 12 V10 a4 4 0 0 1 4 -4 H24 a4 4 0 0 1 4 4 V12 Z" fill="#ffd34d" />
      <path d="M5 17 H17 M5 22 H23" stroke="#c9d6ff" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M10 28 L8 36 H20 L18 28 Z" fill="#c9d6ff" />
    </g>
  );
}

/** Where a journey starts: a trophy on the winners' page, a project on the other. */
type From = "trophy" | "project";

/** The rocket, nose to the right, tail at (0,0); about 34 long. */
function MiniRocket() {
  return (
    <g>
      <path d="M2 -4 L-3 -10 H4 L11 -4 Z M2 4 L-3 10 H4 L11 4 Z" fill="#f5132f" />
      <path d="M0 -4 H18 C 25 -4, 30 -2, 34 0 C 30 2, 25 4, 18 4 H0 Z" fill="#0b1240" stroke="#c9d6ff" strokeWidth="0.8" />
      <path d="M0 0 H34 C 30 2, 25 4, 18 4 H0 Z" fill="#05081f" />
      <circle cx="20" cy="-0.4" r="1.9" fill="#8fb4ff" stroke="#fff" strokeWidth="0.6" />
      <path d="M0 -2.6 L-7 0 L0 2.6 Z" fill="#fff" />
    </g>
  );
}

/** The planet as on the first screen: white atmosphere, red rim, dark body. */
function Planet({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#d2d6e3" />
      <circle cx={cx} cy={cy} r={r * 0.86} fill="#f5132f" />
      <circle cx={cx} cy={cy} r={r * 0.7} fill="#a80d38" />
      <circle cx={cx} cy={cy} r={r * 0.56} fill="#3b1c36" />
      <circle cx={cx} cy={cy} r={r * 0.42} fill="#17222f" />
    </g>
  );
}

function Sparkle({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 -5 L1.2 -1.2 L5 0 L1.2 1.2 L0 5 L-1.2 1.2 L-5 0 L-1.2 -1.2 Z" fill="#fff" />;
}

/** From the trophy (or the project), by rocket, to a flag on the planet: the headline as a picture. */
export function JourneyArt({ from = "trophy" }: { from?: From }) {
  return (
    <svg className={styles.journey} viewBox="0 0 320 104" aria-hidden="true">
      <defs>
        <linearGradient id="shv-trail" gradientUnits="userSpaceOnUse" x1="150" y1="0" x2="52" y2="0">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.25" stopColor="#ffe94d" />
          <stop offset="0.5" stopColor="#46f07a" />
          <stop offset="0.75" stopColor="#4d8dff" />
          <stop offset="1" stopColor="#9a5cff" stopOpacity="0" />
        </linearGradient>
        <clipPath id="shv-frame">
          <rect width="320" height="104" rx="14" />
        </clipPath>
      </defs>
      <g clipPath="url(#shv-frame)">
        <rect width="320" height="104" fill="#0a34f2" opacity="0.35" />
        <Planet cx={300} cy={128} r={76} />
        {/* the way there */}
        <path d="M62 50 C 112 6, 196 -2, 250 46" fill="none" stroke="#fff" strokeWidth="1.6" strokeDasharray="1 7" strokeLinecap="round" opacity="0.8" />
        <path d="M62 50 C 84 31, 112 19, 146 15" fill="none" stroke="url(#shv-trail)" strokeWidth="4.5" strokeLinecap="round" />
        <g transform="translate(146 15) rotate(-5)">
          <MiniRocket />
        </g>
        {/* the flag where it lands */}
        <path d="M252 62 V32" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M253 32 L272 38 L253 45 Z" fill="#fff" />
        <g transform="translate(22 42)">{from === "trophy" ? <Trophy /> : <ProjectMark />}</g>
        <Sparkle x={104} y={66} s={0.7} />
        <Sparkle x={198} y={34} />
        <Sparkle x={228} y={12} s={0.6} />
        <Sparkle x={14} y={20} s={0.6} />
      </g>
    </svg>
  );
}

/** Four weeks: four moons on one orbit round the planet. */
export function WeeksArt() {
  return (
    <svg className={styles.statArt} viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="32" rx="27" ry="11" transform="rotate(-22 32 32)" fill="none" stroke="#fff" strokeWidth="1.2" opacity="0.6" />
      <Planet cx={32} cy={32} r={13} />
      <circle cx="8.6" cy="37" r="3.6" fill="#fff" />
      <circle cx="22" cy="46.3" r="3" fill="#ffe94d" />
      <circle cx="52" cy="35.5" r="3" fill="#46f07a" />
      <circle cx="48" cy="18.4" r="3" fill="#4d8dff" />
    </svg>
  );
}

/** A start: the rocket leaving the pad. `newYear` adds fireworks, for the start after the New Year. */
export function StartArt({ newYear = false }: { newYear?: boolean }) {
  const id = newYear ? "shv-flame2" : "shv-flame";
  return (
    <svg className={styles.statArt} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.35" stopColor="#ffe94d" />
          <stop offset="0.7" stopColor="#ff9a3d" />
          <stop offset="1" stopColor="#ff3d5a" stopOpacity="0" />
        </linearGradient>
      </defs>
      {newYear && (
        <g strokeWidth="1.6" strokeLinecap="round" fill="none">
          <path d="M11 13 V7 M11 13 L6 9.5 M11 13 L16 9.5 M11 13 L6.5 17 M11 13 L15.5 17" stroke="#ffe94d" />
          <path d="M53 20 V14 M53 20 L48 16.5 M53 20 L58 16.5 M53 20 L48.5 24 M53 20 L57.5 24" stroke="#2ee6e6" />
          <path d="M50 4 V1 M50 4 L47.4 5.6 M50 4 L52.6 5.6" stroke="#ff8fb0" />
        </g>
      )}
      <path d="M26 38 C 26 48, 29 55, 32 62 C 35 55, 38 48, 38 38 Z" fill={`url(#${id})`} />
      <path d="M23 30 L15 42 H23 Z M41 30 L49 42 H41 Z" fill="#f5132f" />
      <path d="M32 4 C 39 11, 41 22, 41 38 H23 C 23 22, 25 11, 32 4 Z" fill="#0b1240" stroke="#c9d6ff" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M32 4 C 39 11, 41 22, 41 38 H32 Z" fill="#05081f" />
      <path d="M26.6 14 H37.4" stroke="#f5132f" strokeWidth="2" />
      <circle cx="32" cy="24" r="4" fill="#8fb4ff" stroke="#fff" strokeWidth="1.2" />
      <path d="M8 52 H18 M46 52 H56 M4 58 H14 M50 58 H60" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}

/** Mentor sessions: a mentor and a student, and three beats in the speech bubble for three times a week. */
export function MentorArt() {
  return (
    <svg className={styles.helpArt} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="3" y="3" width="34" height="18" rx="9" fill="#fff" />
      <path d="M27 19 L36 27 L22 20 Z" fill="#fff" />
      <circle cx="12" cy="12" r="2.4" fill="#f5132f" />
      <circle cx="20" cy="12" r="2.4" fill="#ffb300" />
      <circle cx="28" cy="12" r="2.4" fill="#4d8dff" />
      <circle cx="46" cy="27" r="8" fill="#d2d6e3" />
      <path d="M30 60 C 30 44, 62 44, 62 60 Z" fill="#d2d6e3" />
      <circle cx="21" cy="37" r="8" fill="#ff8fb0" />
      <path d="M4 64 C 4 48, 38 48, 38 64 Z" fill="#f5132f" />
    </svg>
  );
}

/** Frameworks: a canvas of boxes with notes on it. */
export function FrameworkArt() {
  return (
    <svg className={styles.helpArt} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="5" y="11" width="54" height="42" rx="6" fill="#0b1240" stroke="#fff" strokeWidth="1.6" />
      <path d="M23 11 V39 M41 11 V39 M5 39 H59 M32 39 V53" stroke="#fff" strokeWidth="1.2" opacity="0.6" />
      <rect x="9" y="16" width="10" height="9" rx="1.5" fill="#ffe94d" />
      <rect x="9" y="27.5" width="10" height="7" rx="1.5" fill="#46f07a" />
      <rect x="27" y="20" width="10" height="9" rx="1.5" fill="#ff8fb0" />
      <rect x="45" y="15.5" width="10" height="8" rx="1.5" fill="#4d8dff" />
      <rect x="45" y="26" width="10" height="8" rx="1.5" fill="#ffe94d" />
      <rect x="10" y="43" width="17" height="6" rx="1.5" fill="#2ee6e6" />
      <rect x="37" y="43" width="17" height="6" rx="1.5" fill="#ff9a3d" />
      <Sparkle x={56} y={7} s={0.9} />
    </svg>
  );
}

/** Updates and tools: progress going up, and a wrench. */
export function ToolsArt() {
  return (
    <svg className={styles.helpArt} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="6" y="40" width="10" height="16" rx="2" fill="#4d8dff" />
      <rect x="20" y="31" width="10" height="25" rx="2" fill="#2ee6e6" />
      <rect x="34" y="21" width="10" height="35" rx="2" fill="#46f07a" />
      <path d="M6 30 L20 20 L30 24 L47 8" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M39 7 H48 V16" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      {/* wrench */}
      <path d="M45 43 L57 55" stroke="#ffd34d" strokeWidth="6" strokeLinecap="round" />
      <circle cx="43.5" cy="41.5" r="7.5" fill="#ffd34d" />
      <path d="M43.5 41.5 L35 33 L41 32.2 Z" fill="#0b1240" />
      <circle cx="42" cy="40" r="2.6" fill="#0b1240" />
    </svg>
  );
}

/** The goal: the project going round a loop, with a reply coming back each time. */
export function LoopArt() {
  return (
    <svg className={styles.loopArt} viewBox="0 0 120 84" aria-hidden="true">
      <defs>
        <linearGradient id="shv-loop" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="100" y2="0">
          <RainbowStops />
        </linearGradient>
      </defs>
      <path d="M96 42 A 36 30 0 0 1 28 55" fill="none" stroke="url(#shv-loop)" strokeWidth="6" strokeLinecap="round" />
      <path d="M24 42 A 36 30 0 0 1 92 29" fill="none" stroke="url(#shv-loop)" strokeWidth="6" strokeLinecap="round" />
      <path d="M20 47 L28 56 L37 49" fill="none" stroke="#9a5cff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M100 37 L92 28 L83 35" fill="none" stroke="#ff3d5a" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <g transform="translate(42 48) rotate(-24) scale(1.05)">
        <MiniRocket />
      </g>
      <rect x="2" y="4" width="26" height="16" rx="8" fill="#fff" />
      <path d="M18 18 L26 27 L12 19 Z" fill="#fff" />
      <path d="M9 12 l3.5 3.5 l7 -7" fill="none" stroke="#17a34a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <Sparkle x={108} y={62} s={0.8} />
      <Sparkle x={98} y={10} s={0.6} />
    </svg>
  );
}

/** Free for winners: the trophy itself. */
export function WinnerArt() {
  return (
    <svg className={styles.statArt} viewBox="0 0 64 64" aria-hidden="true">
      <g transform="translate(12 8) scale(1.4)">
        <Trophy />
      </g>
      <Sparkle x={8} y={12} s={0.8} />
      <Sparkle x={58} y={30} s={0.6} />
    </svg>
  );
}

/** The price: a baht coin and a QR mark for PromptPay. */
export function PriceArt() {
  return (
    <svg className={styles.statArt} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="26" cy="28" r="20" fill="#e8a11a" />
      <circle cx="26" cy="26" r="20" fill="#ffd34d" />
      <circle cx="26" cy="26" r="15" fill="none" stroke="#e8a11a" strokeWidth="1.6" />
      <text x="26" y="33" textAnchor="middle" fontSize="20" fontWeight="600" fill="#7a4a00" style={{ fontFamily: "var(--font-high-anuphan), sans-serif" }}>
        ฿
      </text>
      <rect x="36" y="36" width="24" height="24" rx="5" fill="#0b1240" stroke="#fff" strokeWidth="1.4" />
      <path d="M41 41 h6 v6 h-6 Z M50 41 h5 v5 h-5 Z M41 50 h5 v5 h-5 Z" fill="none" stroke="#fff" strokeWidth="1.6" />
      <path d="M50.5 50 h2 v2 h-2 Z M54 53.5 h1.6 v1.6 H54 Z" fill="#fff" />
    </svg>
  );
}

/** The ending: light from the trophy (or the project) opens into a rainbow and carries the rocket off the stage. */
export function FinaleArt({ from = "trophy" }: { from?: From }) {
  return (
    <svg className={styles.finaleArt} viewBox="0 0 240 132" aria-hidden="true">
      <defs>
        <linearGradient id="shv-fan" gradientUnits="userSpaceOnUse" x1="150" y1="20" x2="186" y2="76">
          <RainbowStops />
        </linearGradient>
        <linearGradient id="shv-fade" gradientUnits="userSpaceOnUse" x1="60" y1="92" x2="200" y2="30">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.7" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <filter id="shv-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>
      {/* the stage */}
      <ellipse cx="62" cy="122" rx="52" ry="7" fill="#fff" opacity="0.14" />
      <path d="M22 116 H102 V122 H22 Z" fill="#fff" opacity="0.3" />
      {/* light from the cup */}
      <path d="M58 86 L196 8 L232 62 Z" fill="url(#shv-fan)" opacity="0.85" filter="url(#shv-soft)" />
      <path d="M58 86 L196 8 L232 62 Z" fill="url(#shv-fade)" />
      <g transform="translate(196 30) rotate(-27)">
        <g transform="scale(1.25)">
          <MiniRocket />
        </g>
      </g>
      <g transform="translate(34 64) scale(1.45)">{from === "trophy" ? <Trophy /> : <ProjectMark />}</g>
      <Sparkle x={128} y={58} />
      <Sparkle x={168} y={62} s={0.7} />
      <Sparkle x={150} y={30} s={0.6} />
      <Sparkle x={14} y={40} s={0.7} />
    </svg>
  );
}

/** Where each numbered need sits inside the iceberg, in the order ShiftHighWhy lists them. */
const NEED_SPOTS = [
  [122, 92],
  [196, 88],
  [104, 128],
  [160, 122],
  [222, 126],
  [168, 162],
] as const;

/**
 * Building is the tip: the small white part above the water, with an AI spark on it. Everything it
 * takes to reach real use is the mass below, one numbered spot for each need in the list beside it.
 */
export function IcebergArt() {
  return (
    <svg className={styles.icebergArt} viewBox="0 0 320 196" aria-hidden="true">
      <defs>
        <linearGradient id="shv-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a34f2" stopOpacity="0.5" />
          <stop offset="1" stopColor="#020b44" stopOpacity="0.75" />
        </linearGradient>
        <linearGradient id="shv-ice" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a9c2ff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#4d74f5" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id="shv-water" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="320" y2="0">
          <RainbowStops />
        </linearGradient>
        <clipPath id="shv-berg-frame">
          <rect width="320" height="196" rx="14" />
        </clipPath>
      </defs>
      <g clipPath="url(#shv-berg-frame)">
        <rect y="62" width="320" height="134" fill="url(#shv-sea)" />
        {/* the mass below */}
        <path d="M92 62 L82 92 L62 112 L78 152 L124 182 L178 190 L232 172 L262 132 L246 98 L262 62 Z" fill="url(#shv-ice)" />
        <path d="M92 62 L140 104 L82 92 M140 104 L78 152 M140 104 L178 190 M140 104 L210 96 L262 62 M210 96 L262 132 M210 96 L232 172" fill="none" stroke="#fff" strokeWidth="0.8" opacity="0.28" />
        {/* the tip */}
        <path d="M148 62 L164 26 L178 42 L190 16 L210 62 Z" fill="#f4f6ff" />
        <path d="M178 42 L190 16 L210 62 H184 Z" fill="#d2d6e3" />
        <path d="M164 26 L170 62 H148 Z" fill="#fff" />
        {/* the waterline */}
        <path d="M0 62 C 14 58, 26 66, 40 62 S 66 58, 80 62 S 106 66, 120 62 S 146 58, 160 62 S 186 66, 200 62 S 226 58, 240 62 S 266 66, 280 62 S 306 58, 320 62" fill="none" stroke="url(#shv-water)" strokeWidth="2.4" strokeLinecap="round" />
        {/* the AI spark on the tip */}
        <circle cx="222" cy="24" r="12" fill="#ffd34d" />
        <path d="M222 14.5 L224.4 21.6 L231.5 24 L224.4 26.4 L222 33.5 L219.6 26.4 L212.5 24 L219.6 21.6 Z" fill="#fff" />
        <path d="M211 30 L201 36" stroke="#ffd34d" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="1 4" />
        {NEED_SPOTS.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="10" fill="#fff" />
            <text x={x} y={y + 4.2} textAnchor="middle" fontSize="12" fontWeight="700" fill="#06166a" style={{ fontFamily: "var(--font-high-anuphan), sans-serif" }}>
              {i + 1}
            </text>
          </g>
        ))}
        <Sparkle x={36} y={24} s={0.7} />
        <Sparkle x={292} y={40} s={0.6} />
        <Sparkle x={96} y={18} s={0.5} />
      </g>
    </svg>
  );
}

/** A project that ends in the bin: the slides and the certificate, thrown away. */
export function TrashArt() {
  return (
    <svg className={styles.versusArt} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M22 6 L40 9 L37 26 L19 23 Z" fill="#aeb6d6" />
      <path d="M24.5 11 L36 13 M24 15.5 L33 17" stroke="#6f7aa8" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M38 12 L50 18 L45 30 L34 25 Z" fill="#8791ba" />
      <path d="M13 26 H51" stroke="#c9d0ea" strokeWidth="3" strokeLinecap="round" />
      <path d="M17 26 H47 L44 59 H20 Z" fill="#3a4573" stroke="#c9d0ea" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M26 33 L27 53 M32 33 V53 M38 33 L37 53" stroke="#c9d0ea" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

/** A project with real value: something on a screen that people use, and come back to. */
export function ValueArt() {
  return (
    <svg className={styles.versusArt} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="shv-bar" gradientUnits="userSpaceOnUse" x1="10" y1="0" x2="54" y2="0">
          <RainbowStops />
        </linearGradient>
      </defs>
      <rect x="10" y="6" width="44" height="32" rx="6" fill="#0b1240" stroke="#fff" strokeWidth="1.6" />
      <path d="M10 14 V12 a6 6 0 0 1 6 -6 H48 a6 6 0 0 1 6 6 V14 Z" fill="url(#shv-bar)" />
      <path d="M23 25 l6 6 l12 -12" fill="none" stroke="#46f07a" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="47" r="5" fill="#ff8fb0" />
      <path d="M7 62 C 7 52, 25 52, 25 62 Z" fill="#f5132f" />
      <circle cx="32" cy="45" r="5.5" fill="#ffe94d" />
      <path d="M22 62 C 22 50, 42 50, 42 62 Z" fill="#ffb300" />
      <circle cx="48" cy="47" r="5" fill="#8fb4ff" />
      <path d="M39 62 C 39 52, 57 52, 57 62 Z" fill="#4d8dff" />
      <Sparkle x={58} y={8} s={0.8} />
    </svg>
  );
}
