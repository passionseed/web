/**
 * The seed: PassionSeed's own mascot (a black seed with big googly eyes,
 * wrapped in flame) as island pixel art. It hosts the daily peer round, so
 * it comes in two sizes:
 *
 * - SEED_PORTRAIT: a 32 x 32 close-up for sheets and speech bubbles, in its
 *   own inks (SEED_INK), shown in the DOM by components/shift/island/seed.
 * - SEED_MAP_ART: a 13 x 14 sprite at the scale of the map's people (the
 *   visitor is 10 x 14), in the island palette with the people's "o"
 *   outline, so the live atlas grades it with the hour like everything else.
 *
 * The flame is the campfire's technique: no gradient, a lit edge on the left,
 * an orange (coral on the map) edge low on the right, one inner lick. Every
 * flicker frame moves only the tongue tips, so the face never jumps.
 *
 * Pure data and pure functions; nothing here touches a canvas or the DOM.
 */

type Art = readonly string[];

export type SeedMood = "idle" | "happy" | "thinking";

/**
 * The portrait's inks. The outline is the cozy set's walnut (--cz-outline)
 * and the mouth the island's coral (PALETTE "r"); the flame keeps the
 * mascot's own yellow and orange, because the island's lamp gold and coral
 * wash out to a pale peach on parchment and stop reading as fire.
 */
export const SEED_INK: Readonly<Record<string, string>> = {
  o: "#2B1A10",
  l: "#FFE58A",
  Y: "#FFC43D",
  O: "#F28A1E",
  k: "#1E1918",
  j: "#3E3436",
  w: "#FFFDF5",
  r: "#DE796C",
};

export const SEED_PORTRAIT_SIZE = 32;

/** The centre of each googly eye in the portrait: a 5 x 5 white disc in a walnut ring. */
export const SEED_EYES: readonly (readonly [number, number])[] = [
  [11, 23],
  [21, 23],
];

/**
 * Close-up frames, 32 x 32 in SEED_INK. idle_0..2 are the flame's flicker
 * (eyes on the bubble to its right); happy_0..1 look up at the viewer with
 * raised brows and a grin, the flame taller; thinking_0 looks up and away
 * with one brow up.
 */
export const SEED_PORTRAIT: Readonly<Record<string, Art>> = {
  idle_0: [
    "........................o.......",
    ".......................olo......",
    ".....................oolYo......",
    ".............o......ollYYo......",
    "............olo....olYYYYo..o...",
    "....o......olYo...olYYYYYo.olo..",
    "...olo.....olYlo.olYOYYYYo.olo..",
    "...ollo...olYOYoolYOYYYYYoolYo..",
    "...olYlo..olOYYllYOYYYYYYoolYo..",
    "....olYYoolYYYYYYYOYYYYYYolOYo..",
    "....olYYYolYYYYYYOYYYYYYYYYOOo..",
    ".....olYYYYYYYYYYYYYYYYYYYOOo...",
    ".....olYYYYYYYYkkkkkYYYYYYoo....",
    "....oYYYYYYYYkjkkkkkkkYYYYYo....",
    "...oYYYYYYYYkjkkkkkkkkYYYYYo....",
    "...oYYYYYYYkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYYkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYkkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYkkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYkkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYoookkkkkkkoooYYYYOo...",
    "..oYYYYYYowwwokkkkkowwwoYYYOo...",
    "..oYYYYYowwwwwokkkowwwwwoYYOo...",
    "..oYYYYYowwwkkokkkowwwkkoYYOo...",
    "..oYYYYYowwwkkokkkowwwkkoYYOo...",
    "...oYYYYYowwwokkkkkowwwoYYOo....",
    "...oYYYYYYoookkkkkkkoooYYYOo....",
    "....oYYYYYYYYYYkkkkYYYYYYOo.....",
    ".....ooYYYYYYYYYYYYYYYOOOo......",
    ".......oooYYYOOOOOOOOOooo.......",
    "..........oooooooooooo..........",
    "................................",
  ],
  idle_1: [
    ".......................o........",
    "......................olo.......",
    ".....................olYlo......",
    "....................olYYYo......",
    "...o........o......olYYYYo......",
    "..olo......olo....olYYYYYo..o...",
    "..ollo.....ollo..olYOYYYYo.olo..",
    "...ollo...olYOloolYOYYYYYoolYo..",
    "...olYlo..olOYYllYOYYYYYYoolYo..",
    "....olYYoolYYYYYYYOYYYYYYolOYo..",
    "....olYYYolYYYYYYOYYYYYYYYYOOo..",
    ".....olYYYYYYYYYYYYYYYYYYYOOo...",
    ".....olYYYYYYYYkkkkkYYYYYYoo....",
    "....oYYYYYYYYkjkkkkkkkYYYYYo....",
    "...oYYYYYYYYkjkkkkkkkkYYYYYo....",
    "...oYYYYYYYkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYYkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYkkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYkkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYkkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYoookkkkkkkoooYYYYOo...",
    "..oYYYYYYowwwokkkkkowwwoYYYOo...",
    "..oYYYYYowwwwwokkkowwwwwoYYOo...",
    "..oYYYYYowwwkkokkkowwwkkoYYOo...",
    "..oYYYYYowwwkkokkkowwwkkoYYOo...",
    "...oYYYYYowwwokkkkkowwwoYYOo....",
    "...oYYYYYYoookkkkkkkoooYYYOo....",
    "....oYYYYYYYYYYkkkkYYYYYYOo.....",
    ".....ooYYYYYYYYYYYYYYYOOOo......",
    ".......oooYYYOOOOOOOOOooo.......",
    "..........oooooooooooo..........",
    "................................",
  ],
  idle_2: [
    ".........................o......",
    "........................olo.....",
    "............o........ooolOo.....",
    "...........olo......olllYo...o..",
    "...........ollo....olYYYYo..olo.",
    "....o......olYo...olYYYYYo.olOo.",
    "...olo.....olYlo.olYOYYYYo.olo..",
    "...ollo...olYOYoolYOYYYYYoolYo..",
    "...olYlo..olOYYllYOYYYYYYoolYo..",
    "....olYYoolYYYYYYYOYYYYYYolOYo..",
    "....olYYYolYYYYYYOYYYYYYYYYOOo..",
    ".....olYYYYYYYYYYYYYYYYYYYOOo...",
    ".....olYYYYYYYYkkkkkYYYYYYoo....",
    "....oYYYYYYYYkjkkkkkkkYYYYYo....",
    "...oYYYYYYYYkjkkkkkkkkYYYYYo....",
    "...oYYYYYYYkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYYkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYkkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYkkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYkkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYoookkkkkkkoooYYYYOo...",
    "..oYYYYYYowwwokkkkkowwwoYYYOo...",
    "..oYYYYYowwwwwokkkowwwwwoYYOo...",
    "..oYYYYYowwwkkokkkowwwkkoYYOo...",
    "..oYYYYYowwwkkokkkowwwkkoYYOo...",
    "...oYYYYYowwwokkkkkowwwoYYOo....",
    "...oYYYYYYoookkkkkkkoooYYYOo....",
    "....oYYYYYYYYYYkkkkYYYYYYOo.....",
    ".....ooYYYYYYYYYYYYYYYOOOo......",
    ".......oooYYYOOOOOOOOOooo.......",
    "..........oooooooooooo..........",
    "................................",
  ],
  happy_0: [
    ".........................o......",
    "........................olo.....",
    "............o........ooolOo.....",
    "...........olo......olllYo...o..",
    "...o.......ollo....olYYYYo..olo.",
    "..olo......olYo...olYYYYYo.olOo.",
    "..ollo.....olYlo.olYOYYYYo.olo..",
    "...ollo...olYOYoolYOYYYYYoolYo..",
    "...olYlo..olOYYllYOYYYYYYoolYo..",
    "....olYYoolYYYYYYYOYYYYYYolOYo..",
    "....olYYYolYYYYYYOYYYYYYYYYOOo..",
    ".....olYYYYYYYYYYYYYYYYYYYOOo...",
    ".....olYYYYYYYYkkkkkYYYYYYoo....",
    "....oYYYYYYYYkjkkkkkkkYYYYYo....",
    "...oYYYYYYYYkjkkkkkkkkYYYYYo....",
    "...oYYYYYYYkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYYwwkkkkkkkwwkYYYYOo...",
    "..oYYYYYYYwkkwkkkkkwkkwYYYYOo...",
    "..oYYYYYYYkkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYkkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYoookkkkkkkoooYYYYOo...",
    "..oYYYYYYowwwokkkkkowwwoYYYOo...",
    "..oYYYYYowwkkwokkkowwkkwoYYOo...",
    "..oYYYYYowwkkwokkkowwkkwoYYOo...",
    "..oYYYYYowwwwwokkkowwwwwoYYOo...",
    "...oYYYYYowwworrrrrowwwoYYOo....",
    "...oYYYYYYoookkrrrkkoooYYYOo....",
    "....oYYYYYYYYYYkkkkYYYYYYOo.....",
    ".....ooYYYYYYYYYYYYYYYOOOo......",
    ".......oooYYYOOOOOOOOOooo.......",
    "..........oooooooooooo..........",
    "................................",
  ],
  happy_1: [
    "........................o.......",
    ".......................olo......",
    ".....................oolYo......",
    ".............o......ollYYo......",
    "............olo....olYYYYo..o...",
    "....o......olYo...olYYYYYo.olo..",
    "...olo.....olYlo.olYOYYYYo.olo..",
    "...ollo...olYOYoolYOYYYYYoolYo..",
    "...olYlo..olOYYllYOYYYYYYoolYo..",
    "....olYYoolYYYYYYYOYYYYYYolOYo..",
    "....olYYYolYYYYYYOYYYYYYYYYOOo..",
    ".....olYYYYYYYYYYYYYYYYYYYOOo...",
    ".....olYYYYYYYYkkkkkYYYYYYoo....",
    "....oYYYYYYYYkjkkkkkkkYYYYYo....",
    "...oYYYYYYYYkjkkkkkkkkYYYYYo....",
    "...oYYYYYYYkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYYwwkkkkkkkwwkYYYYOo...",
    "..oYYYYYYYwkkwkkkkkwkkwYYYYOo...",
    "..oYYYYYYYkkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYkkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYoookkkkkkkoooYYYYOo...",
    "..oYYYYYYowwwokkkkkowwwoYYYOo...",
    "..oYYYYYowwkkwokkkowwkkwoYYOo...",
    "..oYYYYYowwkkwokkkowwkkwoYYOo...",
    "..oYYYYYowwwwwokkkowwwwwoYYOo...",
    "...oYYYYYowwworrrrrowwwoYYOo....",
    "...oYYYYYYoookkrrrkkoooYYYOo....",
    "....oYYYYYYYYYYkkkkYYYYYYOo.....",
    ".....ooYYYYYYYYYYYYYYYOOOo......",
    ".......oooYYYOOOOOOOOOooo.......",
    "..........oooooooooooo..........",
    "................................",
  ],
  thinking_0: [
    "........................o.......",
    ".......................olo......",
    ".....................oolYo......",
    "....................ollYYo......",
    "............o......olYYYYo......",
    "....o......olo....olYYYYYo..o...",
    "...olo.....ollo..olYOYYYYo.olo..",
    "...ollo...olYOloolYOYYYYYoolYo..",
    "...olYlo..olOYYllYOYYYYYYoolYo..",
    "....olYYoolYYYYYYYOYYYYYYolOYo..",
    "....olYYYolYYYYYYOYYYYYYYYYOOo..",
    ".....olYYYYYYYYYYYYYYYYYYYOOo...",
    ".....olYYYYYYYYkkkkkYYYYYYoo....",
    "....oYYYYYYYYkjkkkkkkkYYYYYo....",
    "...oYYYYYYYYkjkkkkkkkkYYYYYo....",
    "...oYYYYYYYkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYYkkkkkkkkkwwkYYYYOo...",
    "..oYYYYYYYkkkkkkkkkwkkwYYYYOo...",
    "..oYYYYYYYkkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYkkkkkkkkkkkkkYYYYOo...",
    "..oYYYYYYYoookkkkkkkoooYYYYOo...",
    "..oYYYYYYowwwokkkkkowwwoYYYOo...",
    "..oYYYYYowkkwwokkkowkkwwoYYOo...",
    "..oYYYYYowkkwwokkkowkkwwoYYOo...",
    "..oYYYYYowwwwwokkkowwwwwoYYOo...",
    "...oYYYYYowwwokrrrkowwwoYYOo....",
    "...oYYYYYYoookkkkkkkoooYYYOo....",
    "....oYYYYYYYYYYkkkkYYYYYYOo.....",
    ".....ooYYYYYYYYYYYYYYYOOOo......",
    ".......oooYYYOOOOOOOOOooo.......",
    "..........oooooooooooo..........",
    "................................",
  ],
};

/** The pixels of a 5 x 5 eye disc (its corners belong to the ring). */
function inDisc(dx: number, dy: number): boolean {
  return Math.abs(dx) <= 2 && Math.abs(dy) <= 2 && !(Math.abs(dx) === 2 && Math.abs(dy) === 2);
}

/**
 * The same frame with both eyes shut: each white disc (pupil and all) turns
 * to the seed's dark, with one white lid line across its middle. Size and
 * every other pixel stay, so it drops into any loop.
 */
export function blinkPortrait(rows: Art): string[] {
  const grid = rows.map((row) => [...row]);
  for (const [cx, cy] of SEED_EYES) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (inDisc(dx, dy)) grid[cy + dy][cx + dx] = dy === 0 ? "w" : "k";
      }
    }
  }
  return grid.map((row) => row.join(""));
}

/**
 * Map sprites, 13 x 14, in the island palette (bot/assets/island/sprites.ts):
 * "o" the outline and the seed, "y" the flame, "i" its lit edge, "r" its
 * shade, "f" the eyes. Three flicker frames, a blink and a happy look.
 */
export const SEED_MAP_ART: Readonly<Record<string, Art>> = {
  seed_host_0: [
    "........o....",
    "..o....oyo...",
    ".oyo..oiyo.o.",
    ".oiyooiyrooyo",
    ".oyyyyyyryyyo",
    ".oyyyoooyyyo.",
    "oyyyoooooyyyo",
    "oyyoooooooyyo",
    "oyyoooooooyyo",
    "oyyfffofffyro",
    "oyyffoofforyo",
    ".oyyoooooyro.",
    "..oyyyyyrro..",
    "...ooooooo...",
  ],
  seed_host_1: [
    ".........o...",
    "........oyoo.",
    "..o...ooyyoyo",
    ".oioooiyrooyo",
    ".oyyyyyyryyyo",
    ".oyyyoooyyyo.",
    "oyyyoooooyyyo",
    "oyyoooooooyyo",
    "oyyoooooooyyo",
    "oyyfffofffyro",
    "oyyffoofforyo",
    ".oyyoooooyro.",
    "..oyyyyyrro..",
    "...ooooooo...",
  ],
  seed_host_2: [
    ".............",
    "..o.....o....",
    ".oyo...oyo.o.",
    ".oiyoooyrooyo",
    ".oyyyyyyryyyo",
    ".oyyyoooyyyo.",
    "oyyyoooooyyyo",
    "oyyoooooooyyo",
    "oyyoooooooyyo",
    "oyyfffofffyro",
    "oyyffoofforyo",
    ".oyyoooooyro.",
    "..oyyyyyrro..",
    "...ooooooo...",
  ],
  seed_host_blink: [
    "........o....",
    "..o....oyo...",
    ".oyo..oiyo.o.",
    ".oiyooiyrooyo",
    ".oyyyyyyryyyo",
    ".oyyyoooyyyo.",
    "oyyyoooooyyyo",
    "oyyoooooooyyo",
    "oyyoooooooyyo",
    "oyyoooooooyro",
    "oyyfffofffryo",
    ".oyyoooooyro.",
    "..oyyyyyrro..",
    "...ooooooo...",
  ],
  seed_host_happy: [
    ".........o...",
    "........oyoo.",
    "..o...ooyyoyo",
    ".oioooiyrooyo",
    ".oyyyyyyryyyo",
    ".oyyyoooyyyo.",
    "oyyyoooooyyyo",
    "oyyoooooooyyo",
    "oyyoooooooyyo",
    "oyyffooffoyro",
    "oyyfffofffryo",
    ".oyyoooooyro.",
    "..oyyyyyrro..",
    "...ooooooo...",
  ],
};

/** The map's palette keys that are the flame's own light: untinted at night, like the campfire's (live/atlas.ts LIT_KEYS). */
export const SEED_LIT_KEYS = "yir";

/** Every map sprite of the seed, for the web's atlas (atmosphere.ts webSprites). Built once. */
let sprites: Readonly<Record<string, string[]>> | null = null;
export function seedSprites(): Readonly<Record<string, string[]>> {
  if (!sprites) sprites = Object.fromEntries(Object.entries(SEED_MAP_ART).map(([name, rows]) => [name, [...rows]]));
  return sprites;
}

// ------------------------------------------------------------------ timing

/** One tick: the island's own (live/clock.ts TICK_MS). */
export const SEED_TICK_MS = 125;
/** The flame holds each flicker frame this many ticks. */
const FLICKER_TICKS = 3;
/** The flicker's order: still, lean, still, reach. */
const FLICKER = [0, 1, 0, 2] as const;
/** One loop, in ticks (5 s); the eyes shut for one tick of it. */
export const SEED_LOOP_TICKS = 40;
const BLINK_TICK = 29;
/** Happy bounces between its two frames this often. */
const HAPPY_TICKS = 2;

const wrap = (tick: number) => ((Math.floor(tick) % SEED_LOOP_TICKS) + SEED_LOOP_TICKS) % SEED_LOOP_TICKS;

/**
 * The portrait frame's name at a tick. Tick 0 is each mood's still frame
 * (what reduced motion shows). Idle flickers and blinks once a loop;
 * thinking holds still and blinks; happy bounces and never blinks.
 */
export function seedPortraitName(mood: SeedMood, tick: number): string {
  const t = wrap(tick);
  if (mood === "happy") return `happy_${Math.floor(t / HAPPY_TICKS) % 2}`;
  const blink = t === BLINK_TICK ? "_blink" : "";
  if (mood === "thinking") return `thinking_0${blink}`;
  return `idle_${FLICKER[Math.floor(t / FLICKER_TICKS) % FLICKER.length]}${blink}`;
}

const blinks = new Map<string, string[]>();

/** The portrait at a tick: a frame from SEED_PORTRAIT, or its blink. */
export function seedPortraitAt(mood: SeedMood, tick: number): Art {
  return seedPortraitFrame(seedPortraitName(mood, tick));
}

/** A portrait frame by the name seedPortraitName gives (a SEED_PORTRAIT key, or one with "_blink" after it). */
export function seedPortraitFrame(name: string): Art {
  if (!name.endsWith("_blink")) return SEED_PORTRAIT[name];
  let rows = blinks.get(name);
  if (!rows) {
    rows = blinkPortrait(SEED_PORTRAIT[name.slice(0, -"_blink".length)]);
    blinks.set(name, rows);
  }
  return rows;
}

/** The map sprite's name at a tick, on the same clock: idle flickers and blinks, happy holds its look. */
export function seedMapSprite(mood: Exclude<SeedMood, "thinking">, tick: number): string {
  if (mood === "happy") return "seed_host_happy";
  const t = wrap(tick);
  if (t === BLINK_TICK) return "seed_host_blink";
  return `seed_host_${FLICKER[Math.floor(t / FLICKER_TICKS) % FLICKER.length]}`;
}
