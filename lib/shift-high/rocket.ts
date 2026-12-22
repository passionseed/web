/**
 * A team's own rocket (PS-343): the SHIFT High brand rocket in the team's colours. A design is
 * one number, the seed; the colours come from it, so the database keeps only the seed
 * (shift_high_teams.ship_seed) and the dice button on the team page picks a new one.
 * No database, no React.
 */

export type RocketColors = {
  /** The hull's light-to-dark gradient, top to belly. */
  hull: [string, string, string, string];
  /** The nose cone's metal, top to bottom. */
  nose: [string, string, string];
  /** The cockpit glass, light to dark. */
  glass: [string, string, string];
  /** The band behind the nose, the fin tip and the light on it. */
  accent: string;
  /** What the engines light up on the tail, bright to faint. */
  heat: [string, string, string];
  /** The row of lit ports. */
  lights: string;
};

/** The brand rocket, exactly as the /shift-high first screen draws it. */
export const BRAND_ROCKET: RocketColors = {
  hull: ["#2b3f92", "#121a52", "#090d2c", "#03040f"],
  nose: ["#7f97e6", "#27357c", "#0c1238"],
  glass: ["#a9c2ff", "#4d74f5", "#10236e"],
  accent: "#ff2348",
  heat: ["#ff5a6e", "#d80f3e", "#c00a3a"],
  lights: "#9db8ff",
};

/** Hulls: each a lit top fading to a near-black belly, so every rocket still reads at night. */
const HULLS: RocketColors["hull"][] = [
  BRAND_ROCKET.hull,
  ["#5b6577", "#2c3340", "#151a22", "#05070a"], // graphite
  ["#2f7a6a", "#14423a", "#0a241f", "#020807"], // deep teal
  ["#8a4a2a", "#4a2414", "#26120a", "#090403"], // rust
  ["#6b3f8f", "#35204c", "#1b1028", "#06030a"], // plum
  ["#d9dce4", "#9aa1b2", "#4c5263", "#14161c"], // white hull
  ["#3d6b2f", "#1f3a18", "#10200c", "#040803"], // forest
  ["#a8843a", "#5c4418", "#2e220b", "#0b0803"], // brass
];

const NOSES: RocketColors["nose"][] = [
  BRAND_ROCKET.nose,
  ["#e8ebf2", "#9aa1b2", "#3b4152"],
  ["#ffd36b", "#c48a1a", "#4a3006"],
  ["#9be7d6", "#2f8f7a", "#0d3329"],
];

const GLASSES: RocketColors["glass"][] = [
  BRAND_ROCKET.glass,
  ["#ffe3a8", "#f0a830", "#6a3d06"],
  ["#b8fff0", "#33c7a6", "#0b4a3d"],
  ["#ffc2d8", "#f0508a", "#5a0d2c"],
];

/** Accent, then the three heat stops it lights the tail with. */
const ACCENTS: { accent: string; heat: RocketColors["heat"] }[] = [
  { accent: BRAND_ROCKET.accent, heat: BRAND_ROCKET.heat },
  { accent: "#ff8a1f", heat: ["#ffb066", "#e0660a", "#b84d00"] },
  { accent: "#ffd34d", heat: ["#ffe59a", "#e0a800", "#a87a00"] },
  { accent: "#2fd3a0", heat: ["#8af0cf", "#14a678", "#0b7a57"] },
  { accent: "#4d8bff", heat: ["#9dbdff", "#2a5fe0", "#1a3fa8"] },
  { accent: "#ff5ab4", heat: ["#ff9fd2", "#e02a8a", "#a80f62"] },
];

const LIGHTS = ["#9db8ff", "#ffe08a", "#b8fff0", "#ffffff"];

/** The largest seed: a Postgres integer. */
export const MAX_SEED = 2_147_483_647;

/** A small, fast mix so neighbouring seeds look nothing alike. */
function mix(seed: number, salt: number): number {
  let x = (seed ^ (salt * 0x9e3779b1)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

const pick = <T>(list: readonly T[], seed: number, salt: number): T => list[mix(seed, salt) % list.length];

/** The colours for a seed. Seed 0 is the brand rocket. */
export function rocketColors(seed: number): RocketColors {
  if (!Number.isInteger(seed) || seed <= 0) return BRAND_ROCKET;
  const { accent, heat } = pick(ACCENTS, seed, 4);
  return {
    hull: pick(HULLS, seed, 1),
    nose: pick(NOSES, seed, 2),
    glass: pick(GLASSES, seed, 3),
    accent,
    heat,
    lights: pick(LIGHTS, seed, 5),
  };
}

/** A team's seed before it rolls one: taken from its id, so every team starts with its own look. */
export function seedFromId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  return (h % MAX_SEED) + 1;
}

/** A new seed for the dice button, never the same as the current one. */
export function rollSeed(current: number, random: () => number = Math.random): number {
  for (;;) {
    const next = Math.floor(random() * MAX_SEED) + 1;
    if (next !== current) return next;
  }
}

export function isSeed(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_SEED;
}
