import type { ReactNode } from "react";

/**
 * One glyph per SHIFT High skill, keyed by the skill's stable id.
 * Each is drawn on a 24 x 24 grid with strokes in one colour (currentColor),
 * so it reads at 32px and takes the colour of whatever holds it.
 */
export const SKILL_GLYPHS: Record<string, ReactNode> = {
  // หาความจริงจากคน
  "find-people": (
    <>
      <circle cx="8" cy="8" r="3" />
      <path d="M2.5 19c0-3.5 2.5-5.5 5.5-5.5s5.5 2 5.5 5.5" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M16.5 14c3 0 5 1.8 5 5" />
    </>
  ),
  "mom-test": (
    <>
      <path d="M3 4h18v12h-9l-5 4v-4H3z" />
      <path d="M9.8 8.6c0-1.2 1-2 2.2-2s2.2.8 2.2 1.9c0 1.5-2.2 1.5-2.2 3" />
      <path d="M12 13.4v.2" />
    </>
  ),
  "evidence-log": (
    <>
      <path d="M6 3h12v18H6z" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </>
  ),
  segment: <path d="M3 4h18l-7 8v7l-4-2v-5z" />,
  "workaround-hunt": (
    <>
      <rect x="2" y="8" width="20" height="8" rx="4" transform="rotate(-45 12 12)" />
      <path d="M9.2 14.8l5.6-5.6" />
    </>
  ),
  // คิดให้ถึงราก
  "root-cause": (
    <path d="M3 10h18M12 10V4M12 5c2-2.5 4.5-2.5 6-1-1.5 2.5-4 3-6 1M12 10v4M12 14l-5 3v4M12 14l5 3v4M12 14v7" />
  ),
  assumptions: (
    <path d="M7 18h10M9 21h6M12 3a6 6 0 0 0-3.5 10.900V15h7v-1.100A6 6 0 0 0 12 3z" strokeDasharray="2.6 2.6" />
  ),
  synthesis: (
    <>
      <circle cx="5" cy="5" r="1.8" />
      <circle cx="12" cy="4" r="1.8" />
      <circle cx="19" cy="5" r="1.8" />
      <path d="M6 7l4 7.5M12 6v8M18 7l-4 7.5" />
      <circle cx="12" cy="18" r="3.2" />
    </>
  ),
  "white-space": (
    <>
      <rect x="3" y="3" width="7" height="7" fill="currentColor" />
      <rect x="14" y="3" width="7" height="7" fill="currentColor" />
      <rect x="3" y="14" width="7" height="7" fill="currentColor" />
      <rect x="14" y="14" width="7" height="7" strokeDasharray="2 2.6" />
    </>
  ),
  // สร้างของให้ใช้ได้
  "test-before-build": (
    <path d="M9 3h6M10 3v6l-5.5 9.500c-.7 1.200.2 2.500 1.500 2.500h12c1.300 0 2.200-1.300 1.500-2.500L14 9V3M7.500 15h9" />
  ),
  "scope-mvp": <path d="M7 2v15h15M2 7h15v15" />,
  "ai-build": (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 9.500l3 2.500-3 2.500M13 15h4" />
    </>
  ),
  "make-it-yours": <path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4" />,
  "user-test": (
    <>
      <path d="M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  iterate: (
    <>
      <path d="M20 12a8 8 0 1 1-2.300-5.700" />
      <path d="M20 3v5h-5" />
    </>
  ),
  // ทำให้ไปรอด
  "value-prop": <path d="M7 4h10l4 5-9 11L3 9zM3 9h18" />,
  "business-model": (
    <>
      <ellipse cx="12" cy="7" rx="7" ry="3" />
      <path d="M5 7v5c0 1.700 3.100 3 7 3s7-1.300 7-3V7M5 12v5c0 1.700 3.100 3 7 3s7-1.300 7-3v-5" />
    </>
  ),
  "pricing-test": (
    <>
      <path d="M3 3h8l10 10-8 8L3 11z" />
      <circle cx="7.5" cy="7.5" r="1.2" />
    </>
  ),
  beachhead: <path d="M6 21V3M6 4h11l-3 4 3 4H6M3 21h8" />,
  channels: <path d="M21 3L3 10l7 3 3 7zM10 13L21 3" />,
  metric: <path d="M3 20h18M6 20v-5M12 20v-9M18 20V5" />,
  numbers: <path d="M9 3L7 21M17 3l-2 18M4 9h17M3 15h17" />,
  // ทำงานเป็นทีม
  ownership: (
    <>
      <circle cx="7.5" cy="12" r="4" />
      <path d="M11.500 12H21M17 12v4M20.500 12v3" />
    </>
  ),
  "team-rhythm": <path d="M2 12h5l2.500-7 4 14 2.500-7h6" />,
  feedback: <path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4" />,
  "team-gap": (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M19 6v6M16 9h6" />
    </>
  ),
  // เล่าให้คนเชื่อ
  "pitch-story": (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21M8.500 21h7" />
    </>
  ),
  demo: (
    <>
      <rect x="3" y="4" width="18" height="13" rx="1.5" />
      <path d="M10 8v5l4.500-2.500zM8 21h8" />
    </>
  ),
  "the-ask": (
    <>
      <path d="M4 4h16v11h-6l-2 3-2-3H4z" />
      <path d="M8 9.500h8M13 6.500l3 3-3 3" />
    </>
  ),
  "weekly-update": (
    <>
      <rect x="3" y="5" width="18" height="14" rx="1.5" />
      <path d="M3.500 6.500l8.500 7 8.500-7" />
    </>
  ),
};

/** Shown when a skill has no glyph yet: a plain star point. */
const FALLBACK = <circle cx="12" cy="12" r="3" fill="currentColor" />;

const STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** The glyph as SVG children on its 24 x 24 grid, for drawing inside a larger SVG. */
export function SkillGlyphShape({ id }: { id: string }) {
  return <g {...STROKE}>{SKILL_GLYPHS[id] ?? FALLBACK}</g>;
}

/** The glyph as its own small SVG, for use in text and lists. */
export function SkillGlyph({ id, size = 32 }: { id: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: "none" }}>
      <SkillGlyphShape id={id} />
    </svg>
  );
}
