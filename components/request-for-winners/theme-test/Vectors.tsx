import styles from "./theme.module.css";

/**
 * The two diagrams in the detail cards (the loop and the iceberg). They use the first screen's colours:
 * the dark rocket with red fins and the rainbow beam. The pictures are SceneArt, from the hero's renders.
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

function Sparkle({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 -5 L1.2 -1.2 L5 0 L1.2 1.2 L0 5 L-1.2 1.2 L-5 0 L-1.2 -1.2 Z" fill="#fff" />;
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
