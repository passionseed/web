/**
 * P'Seed, the island's seed host: the same pixel character as Career Radar's
 * guide (GUIDE_HOST in lib/radar-guide/story.ts, "P'Seed"), in two sizes.
 *
 * 1. The portrait (32 x 32, its own palette), shown in the DOM by
 *    components/shift/island/seed/SeedHost.tsx.
 *
 *    COPY. Everything between the "copied from" and "end of copy" lines below
 *    is a byte-for-byte copy of components/radar/guide/story/pixel-art.ts
 *    (HOST_GRID and the host section) and of HOST_IDLE_LOOP and
 *    hostIdleFrameAt in components/radar/guide/story/story-logic.ts, from
 *    passionseed/web PR #343 (branch feat/radar-careers, pixel-art.ts at
 *    b929b1a3). #343 is not on main yet, so the island keeps its own copy
 *    instead of importing an unmerged file. Once #343 lands on main, replace
 *    the copy with a re-export from those two files. Do not edit the copy
 *    here: change P'Seed in Radar and copy it again.
 *    lib/shift-island/__tests__/seed-art.test.ts pins the copy (sizes and a
 *    checksum of every row), so any drift fails a test.
 *
 * 2. The map sprite (13 x 14, the island palette), at the scale of the map's
 *    people (the visitor is 10 x 14), with their "o" outline, so the live
 *    atlas grades it with the hour like everything else.
 *
 * Pure data and pure functions; nothing here touches a canvas or the DOM.
 */

// ---------------------------------------------------------------- copied from #343: pixel-art.ts
export type PixelGrid = readonly string[];
/** Grid character -> CSS colour. Characters missing from the map (and ".") are transparent. */
export type PixelPalette = Readonly<Record<string, string>>;

/** Native host grid size; the webp is this grid scaled 2x (GUIDE_HOST.spriteSize 64x64). */
export const HOST_GRID = { w: 32, h: 32 } as const;

// ---------------------------------------------------------------- host (32x32)
/**
 * The host: the PassionSeed flame (our own logo) holding a mic, drawn from
 * the founder's 32x32 pixel logo with the plum disc taken off. 32x32 cells.
 * Legend: K outline, Y flame, B flame light, F flame orange (and feet),
 * N face, E eyes and brows, M mouth, G mic head, g mic shade, h mic handle.
 */
const HOST_IDLE: PixelGrid = [
  "..................K...K.....K...",
  ".................KFK.KYK...KYK..",
  "...............KKKFYKYYK...KYYK.",
  "..............KYYKKKYYYKKKK.KYYK",
  "..........K...KYYYYYYYYYYBYKKYYK",
  ".........KFK.KYYYBYYYYYBBFYKKYYK",
  "........KFFK.KYYYBBYYYBBYYYYYYYK",
  "........KFFYKYYYYYBBYYBBYYYYYYYK",
  ".......KKFFYKYYYYYBBYYBBYYYYYYK.",
  "......KYYFFYYYYYYYBBYYBBYBYYYK..",
  "......KYYKFFYYYYYYBBYYYBBBYYK...",
  ".....KYYKKKFYYYYYBBYYYYYYYKK....",
  ".....KYYYYYYYYYYYYFYYYYYYYK.....",
  ".....KYYYEYYYYYNNFYYYYYYYYK.KK..",
  "..KKKKYYYYEEYNNNNNNYYYYYYYKKYYK.",
  ".KgGGKYYYYYYENNNNNNEEYYYYYKKYYK.",
  ".KGGgKYYYEEENNNNNNNNYEYYYKKYYK..",
  ".KgGGKKYEENNENNNNNEEEYYYYKYYK...",
  "..KhK.KYEENNENNNNEENNEYYKYYK....",
  "..KhKKKYEEEEENNNNEENNEYYYYK.....",
  "..KhYYYYYEEENNNNNEEEEEYKKK......",
  "..KhYYYYYYYYNNNNNNEEEYYK........",
  "..KhKKKKKYYYNNNNNNNYYYK.........",
  "..KhK...KYYYYNNNNNYYYK..........",
  "...K.....KYYYYYYYYYYK...........",
  "..........KYYYYYYYYK............",
  "...........KKYYYYKK.............",
  "............KFKKKKFK............",
  "............KFK..KFK............",
  "...........KFFK..KFFK...........",
  "............KK....KK............",
  "................................",
];
const HOST_TALK: PixelGrid = [
  "..................K...K.....K...",
  ".................KFK.KYK...KYK..",
  "...............KKKFYKYYK...KYYK.",
  "..............KYYKKKYYYKKKK.KYYK",
  "..........K...KYYYYYYYYYYBYKKYYK",
  ".........KFK.KYYYBYYYYYBBFYKKYYK",
  "........KFFK.KYYYBBYYYBBYYYYYYYK",
  "........KFFYKYYYYYBBYYBBYYYYYYYK",
  ".......KKFFYKYYYYYBBYYBBYYYYYYK.",
  "......KYYFFYYYYYYYBBYYBBYBYYYK..",
  "......KYYKFFYYYYYYBBYYYBBBYYK...",
  ".....KYYKKKFYYYYYBBYYYYYYYKK....",
  ".....KYYYYYYYYYYYYFYYYYYYYK.....",
  ".....KYYYEYYYYYNNFYYYYYYYYK.KK..",
  "..KKKKYYYYEEYNNNNNNYYYYYYYKKYYK.",
  ".KgGGKYYYYYYENNNNNNEEYYYYYKKYYK.",
  ".KGGgKYYYEEENNNNNNNNYEYYYKKYYK..",
  ".KgGGKKYEENNENNNNNEEEYYYYKYYK...",
  "..KhK.KYEENNENNNNEENNEYYKYYK....",
  "..KhKKKYEEEEENNNNEENNEYYYYK.....",
  "..KhYYYYYEEENNNNNEEEEEYKKK......",
  "..KhYYYYYYYYNNNNNNEEEYYK........",
  "..KhKKKKKYYYNNMMMNNYYYK.........",
  "..KhK...KYYYYNNMNNYYYK..........",
  "...K.....KYYYYYYYYYYK...........",
  "..........KYYYYYYYYK............",
  "...........KKYYYYKK.............",
  "............KFKKKKFK............",
  "............KFK..KFK............",
  "...........KFFK..KFFK...........",
  "............KK....KK............",
  "................................",
];
const HOST_WINK: PixelGrid = [
  "..................K...K.....K...",
  ".................KFK.KYK...KYK..",
  "...............KKKFYKYYK...KYYK.",
  "..............KYYKKKYYYKKKK.KYYK",
  "..........K...KYYYYYYYYYYBYKKYYK",
  ".........KFK.KYYYBYYYYYBBFYKKYYK",
  "........KFFK.KYYYBBYYYBBYYYYYYYK",
  "........KFFYKYYYYYBBYYBBYYYYYYYK",
  ".......KKFFYKYYYYYBBYYBBYYYYYYK.",
  "......KYYFFYYYYYYYBBYYBBYBYYYK..",
  "......KYYKFFYYYYYYBBYYYBBBYYK...",
  ".....KYYKKKFYYYYYBBYYYYYYYKK....",
  ".....KYYYYYYYYYYYYFYYYYYYYK.....",
  ".....KYYYEYYYYYNNFYYYYYYYYK.KK..",
  "..KKKKYYYYEEYNNNNNNYYYYYYYKKYYK.",
  ".KgGGKYYYYYYENNNNNNEEYYYYYKKYYK.",
  ".KGGgKYYYEEENNNNNNNNYEYYYKKYYK..",
  ".KgGGKKYEENNENNNNNNNNYYYYKYYK...",
  "..KhK.KYEENNENNNNNEEENYYKYYK....",
  "..KhKKKYEEEEENNNNENNNEYYYYK.....",
  "..KhYYYYYEEENNNNNENNNEYKKK......",
  "..KhYYYYYYYYNNNNNNNNNYYK........",
  "..KhKKKKKYYYNNNNNNNYYYK.........",
  "..KhK...KYYYYNNNNNYYYK..........",
  "...K.....KYYYYYYYYYYK...........",
  "..........KYYYYYYYYK............",
  "...........KKYYYYKK.............",
  "............KFKKKKFK............",
  "............KFK..KFK............",
  "...........KFFK..KFFK...........",
  "............KK....KK............",
  "................................",
];
const HOST_CHEER: PixelGrid = [
  "..................K...K.....K...",
  ".................KFK.KYK...KYK..",
  "...............KKKFYKYYK...KYYK.",
  "..............KYYKKKYYYKKKK.KYYK",
  "..........K...KYYYYYYYYYYBYKKYYK",
  ".........KFK.KYYYBYYYYYBBFYKKYYK",
  "........KFFK.KYYYBBYYYBBYYYYYYYK",
  "........KFFYKYYYYYBBYYBBYYYYYYYK",
  ".......KKFFYKYYYYYBBYYBBYYYYYYK.",
  "......KYYFFYYYYYYYBBYYBBYBYYYK..",
  "......KYYKFFYYYYYYBBYYYBBBYYK...",
  ".....KYYKKKFYYYYYBBYYYYYYYKK....",
  ".....KYYYYYYYYYYYYFYYYYYYYK.....",
  ".....KYYYEYYYYYNNFYYYYYYYYK.KK..",
  "..KKKKYYYYEEYNNNNNNYYYYYYYKKYYK.",
  ".KgGGKYYYYYYENNNNNNEEYYYYYKKYYK.",
  ".KGGgKYYYNNNNNNNNNNNYEYYYKKYYK..",
  ".KgGGKKYNEEENNNNNNNNNYYYYKYYK...",
  "..KhK.KYENNNENNNNNEEENYYKYYK....",
  "..KhKKKYENNNENNNNENNNEYYYYK.....",
  "..KhYYYYYNNNNNNNNENNNEYKKK......",
  "..KhYYYYYYYYNNNNNNNNNYYK........",
  "..KhKKKKKYYYNMMMMMNYYYK.........",
  "..KhK...KYYYYNMMMNYYYK..........",
  "...K.....KYYYYYYYYYYK...........",
  "..........KYYYYYYYYK............",
  "...........KKYYYYKK.............",
  "............KFKKKKFK............",
  "............KFK..KFK............",
  "...........KFFK..KFFK...........",
  "............KK....KK............",
  "................................",
];

/** Eyes shut for a blink, between idle frames. */
const HOST_BLINK: PixelGrid = [
  "..................K...K.....K...",
  ".................KFK.KYK...KYK..",
  "...............KKKFYKYYK...KYYK.",
  "..............KYYKKKYYYKKKK.KYYK",
  "..........K...KYYYYYYYYYYBYKKYYK",
  ".........KFK.KYYYBYYYYYBBFYKKYYK",
  "........KFFK.KYYYBBYYYBBYYYYYYYK",
  "........KFFYKYYYYYBBYYBBYYYYYYYK",
  ".......KKFFYKYYYYYBBYYBBYYYYYYK.",
  "......KYYFFYYYYYYYBBYYBBYBYYYK..",
  "......KYYKFFYYYYYYBBYYYBBBYYK...",
  ".....KYYKKKFYYYYYBBYYYYYYYKK....",
  ".....KYYYYYYYYYYYYFYYYYYYYK.....",
  ".....KYYYEYYYYYNNFYYYYYYYYK.KK..",
  "..KKKKYYYYEEYNNNNNNYYYYYYYKKYYK.",
  ".KgGGKYYYYYYENNNNNNEEYYYYYKKYYK.",
  ".KGGgKYYYYYYNNNNNNNNYEYYYKKYYK..",
  ".KgGGKKYYNNNNNNNNNNNNYYYYKYYK...",
  "..KhK.KYEEEEENNNNNNNNNYYKYYK....",
  "..KhKKKYYNNNNNNNNEEEEEYYYYK.....",
  "..KhYYYYYYYYNNNNNNNNNNYKKK......",
  "..KhYYYYYYYYNNNNNNNNNYYK........",
  "..KhKKKKKYYYNNNNNNNYYYK.........",
  "..KhK...KYYYYNNNNNYYYK..........",
  "...K.....KYYYYYYYYYYK...........",
  "..........KYYYYYYYYK............",
  "...........KKYYYYKK.............",
  "............KFKKKKFK............",
  "............KFK..KFK............",
  "...........KFFK..KFFK...........",
  "............KK....KK............",
  "................................",
];
/** The flame tips sway a cell: idle alternates with this so the flame burns. */
const HOST_FLICK: PixelGrid = [
  "...................K...K.....K..",
  "..................KFK.KYK...KYK.",
  "...............KKKFYKYYK...KYYK.",
  "..............KYYKKKYYYKKKK.KYYK",
  ".........K....KYYYYYYYYYYBYKKYYK",
  "........KFK..KYYYBYYYYYBBFYKKYYK",
  "........KFFK.KYYYBBYYYBBYYYYYYYK",
  "........KFFYKYYYYYBBYYBBYYYYYYYK",
  ".......KKFFYKYYYYYBBYYBBYYYYYYK.",
  "......KYYFFYYYYYYYBBYYBBYBYYYK..",
  "......KYYKFFYYYYYYBBYYYBBBYYK...",
  ".....KYYKKKFYYYYYBBYYYYYYYKK....",
  ".....KYYYYYYYYYYYYFYYYYYYYK.....",
  ".....KYYYEYYYYYNNFYYYYYYYYK.KK..",
  "..KKKKYYYYEEYNNNNNNYYYYYYYKKYYK.",
  ".KgGGKYYYYYYENNNNNNEEYYYYYKKYYK.",
  ".KGGgKYYYEEENNNNNNNNYEYYYKKYYK..",
  ".KgGGKKYEENNENNNNNEEEYYYYKYYK...",
  "..KhK.KYEENNENNNNEENNEYYKYYK....",
  "..KhKKKYEEEEENNNNEENNEYYYYK.....",
  "..KhYYYYYEEENNNNNEEEEEYKKK......",
  "..KhYYYYYYYYNNNNNNEEEYYK........",
  "..KhKKKKKYYYNNNNNNNYYYK.........",
  "..KhK...KYYYYNNNNNYYYK..........",
  "...K.....KYYYYYYYYYYK...........",
  "..........KYYYYYYYYK............",
  "...........KKYYYYKK.............",
  "............KFKKKKFK............",
  "............KFK..KFK............",
  "...........KFFK..KFFK...........",
  "............KK....KK............",
  "................................",
];

/**
 * Frames: idle and talk flap while the host speaks; wink and cheer are moods;
 * flick and blink animate the idle host (HOST_IDLE_LOOP in story-logic.ts).
 */
export const HOST_GRIDS = {
  idle: HOST_IDLE,
  talk: HOST_TALK,
  wink: HOST_WINK,
  cheer: HOST_CHEER,
  flick: HOST_FLICK,
  blink: HOST_BLINK,
} as const satisfies Record<string, PixelGrid>;
export type HostFrame = keyof typeof HOST_GRIDS;

/** The logo's own colours, plus a mic. */
export const HOST_PALETTE: PixelPalette = {
  K: "#2a0d18",
  Y: "#ffc33e",
  B: "#ffe31e",
  F: "#ff8f19",
  N: "#000000",
  E: "#ffffff",
  M: "#ff6a3d",
  G: "#ece6ee",
  g: "#9a8fa0",
  h: "#5a4a60",
};

// ---------------------------------------------------------------- copied from #343: story-logic.ts
/** story-logic.ts names the frames separately; they are pixel-art.ts's HostFrame. */
type HostFrameName = HostFrame;

/** One step of an idle loop: a frame and how long it stays up. */
export interface HostLoopStep {
  frame: HostFrameName;
  ms: number;
}

/**
 * The quiet host, about 3.5s round: the flame sways between idle and flick,
 * with one quick blink. Steps run in order and the loop repeats.
 */
export const HOST_IDLE_LOOP: readonly HostLoopStep[] = [
  { frame: "idle", ms: 420 },
  { frame: "flick", ms: 420 },
  { frame: "idle", ms: 420 },
  { frame: "flick", ms: 420 },
  { frame: "idle", ms: 420 },
  { frame: "flick", ms: 420 },
  { frame: "idle", ms: 300 },
  { frame: "blink", ms: 130 },
  { frame: "idle", ms: 420 },
  { frame: "flick", ms: 420 },
];

/** The idle loop's frame `ms` into the loop (it repeats), for a host driven by a clock. */
export function hostIdleFrameAt(ms: number): HostFrameName {
  const total = HOST_IDLE_LOOP.reduce((sum, step) => sum + step.ms, 0);
  let t = ((ms % total) + total) % total;
  for (const step of HOST_IDLE_LOOP) {
    if (t < step.ms) return step.frame;
    t -= step.ms;
  }
  return HOST_IDLE_LOOP[0].frame;
}

// ---------------------------------------------------------------- end of copy

// ---------------------------------------------------------------- the island's use of the portrait
export type SeedMood = "idle" | "happy" | "thinking";

/**
 * Moods that hold one frame instead of flapping or idling, like Radar's
 * hostHeldFrame: happy holds the cheer, thinking the wink. Idle has none.
 */
export function seedHeldFrame(mood: SeedMood): HostFrame | null {
  if (mood === "happy") return "cheer";
  if (mood === "thinking") return "wink";
  return null;
}

/** The frame for a mood when it is not idling: a held mood, else the mouth open (talk) or shut (idle). */
export function seedFrame(mood: SeedMood, mouthOpen: boolean): HostFrame {
  return seedHeldFrame(mood) ?? (mouthOpen ? "talk" : "idle");
}

/** The mouth flaps this fast while P'Seed talks (Radar's GuideNPC MOUTH_FLAP_MS). */
export const SEED_MOUTH_FLAP_MS = 140;
/** A new line in the bubble: P'Seed talks this long, then goes back to its idle loop. */
export const SEED_TALK_MS = 1400;
