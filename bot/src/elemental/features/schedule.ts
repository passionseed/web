import {
  ApplicationCommandOptionType,
  ButtonStyle,
  ComponentType,
  DiscordAPIError,
  Routes,
  type APIActionRowComponent,
  type APIApplicationCommandSubcommandOption,
  type APIButtonComponent,
  type RESTPostAPIChannelMessageJSONBody,
} from "discord.js";

import {
  addBangkokDays,
  atBangkok,
  bangkokDay,
  bangkokTime,
  isBangkokDay,
  isElementKey,
  scheduledAt,
  ELEMENT_KEYS,
  type ElementKey,
  type ElementalSchedule,
} from "../../../../lib/elemental/core/index";
import { cardPng } from "../../../../lib/elemental/island/card";
import { renderElementalGif } from "../../../../lib/elemental/island/gif";
import { elementalLayout } from "../../../../lib/elemental/island/layout";
import { healthFor, type ElementHealth, type HealthSettings, type HealthTotals } from "../../../../lib/elemental/island/healing";
import { encodePng, renderIsland } from "../../../../lib/elemental/island/render";
import type { NameFont } from "../../../../lib/elemental/island/names";
import { buildElementalScene, MAX_STAGE, type ElementalPlotInput } from "../../../../lib/elemental/island/scene";
import { ElementalDbError, ElementalError } from "../api";
import { BOARD_HEIGHT, canvasLib, drawBoard, FONT } from "../board";
import { renderWebIslandGif } from "../webIsland";
import { say, type ElCtx, type ElementalFeature, type ElementalRuntime, type ElementalSettings } from "../context";
import { NEWS, type FirstFacts } from "../copy/news";
import { SCHEDULE, type CaptionTotals, type SchedulePostName } from "../copy/schedule";
import { newsDigestOn } from "../env";
import { startDbWatch } from "../dbWatch";
import { refreshEvidenceForCard, startEvidenceSync } from "../evidenceSync";
import { cid, isSnowflake, isUuid } from "../ids";
import { startUsageReport } from "../usageReport";
import { buildLegend, legendRows, type LegendRow } from "../legend";
import { realSleep, withRetry } from "../queue";
import { roleId } from "../roles";
import { ACTIONS as TESTER_ACTIONS } from "./tester";

/**
 * Scheduled posts (E19). Every 30 seconds, for each guild in
 * ELEMENTAL_GUILD_IDS, the poller reads that guild's settings.schedule
 * (Bangkok wall clock, elemental_settings.schedule) and sends what is due:
 *
 * - opening (opening_at): the news post with the island (or that day's
 *   card_override image) and the /join and picker steps;
 * - call (call_at): the news post with the campfire voice link, then in the
 *   campfire channel's chat the island PNG and the LEGEND (one line per live
 *   team, "NN · element · project", legend.ts);
 * - card (card_at): the nightly card in news, ONE message: the override for
 *   that day, else ELEMENTAL_CARD_URL (secret header, 10 s timeout), each one
 *   image as it is; else two images, the moving landscape island
 *   (card-map.gif) then the leaderboard (card-board.png, cardFiles), with the
 *   E14 pixel card as the fallback; the totals go in the caption as text.
 * - nudge (nudge_at, 21:00 from Sat 5 to Wed 9 Dec; none on Thu 10 Dec,
 *   after the 18:00 hand-in): one short line in each live team's OWN
 *   channel that has no check-in that day (elemental_bot_teams_to_nudge: no
 *   /checkin, tester entry or finished lesson). Never a DM and never a mention; each team's line is its own part
 *   claim, so no team is nudged twice.
 * - demo (demo_at, Demo Day only): one post in news, the final card (the same
 *   images as the nightly card) with a Demo Day caption.
 *
 * Exactly once, across pollers and restarts. Each post is a GROUP claim
 * (elemental_bot_post_claim, kind sch_<post>, key = Bangkok day, no lease),
 * and each Discord message in it is its own PART claim (no lease). The group
 * is marked 'sent' when every part is sent or already claimed, else 'failed',
 * which the next poll claims again and sends only the parts still missing. A
 * crash between a send and its mark leaves that part claimed for good: never
 * posted twice. Every send also carries a per-part nonce Discord enforces, so
 * a POST discord.js retries returns the first message.
 *
 * Missed post: 15 minutes after a post's time, a probe claims its group with
 * a 10-minute lease (every poll until this poller saw it sent or the note is
 * settled). False means sent (or being sent right now). True means
 * not sent (never claimed, failed, or stuck): the probe releases the group as
 * 'failed' (parts already sent stay sent) and claims the note
 * (sch_missed, "<post>:<day>"), so staff get exactly one note per post.
 *
 * News digest (ELEMENTAL_NEWS_DIGEST, HAC-120): in a server where it is on,
 * the card's caption becomes the digest (copy/news.ts): where teams stand,
 * the teams whose first real tester was logged since the last post, and one
 * next step. Those teams are claimed with the bell's own claim (kind 'bell',
 * key = team id), so a team is announced once whichever path gets there
 * first, and bell.ts posts nothing in news there. Off: today's caption.
 *
 * Health always comes from healthFor (E10 stub, E25 healing), never from the
 * SHIFT calendar or lib/shift/voiceWindow. A day with no schedule entry is
 * silent; the rehearsal guild follows its own row. Host tools: /el post-now
 * and /el card-override. Logs carry codes only, never project names.
 */

export type PostKind = "opening" | "call" | "card" | "nudge" | "demo";
export const POST_KINDS: readonly PostKind[] = ["opening", "call", "card", "nudge", "demo"];
/** What /el post-now can send: the posts, or the campfire picture and legend alone. */
export type NowKind = PostKind | "legend";
export const NOW_KINDS: readonly NowKind[] = ["opening", "call", "legend", "card", "nudge", "demo"];

const TIME_FIELD = { opening: "opening_at", call: "call_at", card: "card_at", nudge: "nudge_at", demo: "demo_at" } as const;

/** elemental_posts kinds: one group claim per post and day. */
export const GROUP_KIND: Record<PostKind, string> = {
  opening: "sch_opening",
  call: "sch_call",
  card: "sch_card",
  nudge: "sch_nudge",
  demo: "sch_demo",
};
/** elemental_posts kinds: one claim per Discord message. */
export const PART_KIND = {
  opening: "sch_opening_msg",
  call: "sch_call_msg",
  campfire: "sch_campfire_img",
  legend: "sch_legend",
  card: "sch_card_msg",
  nudge: "sch_nudge_msg",
  demo: "sch_demo_msg",
} as const;
export const MISSED_KIND = "sch_missed";

export const POLL_MS = 30_000;
/** A post still unsent this long after its time gets one staff note. */
export const MISSED_AFTER_MS = 15 * 60_000;
/** The call is not sent later than this after its time (the campfire is under way). */
export const CALL_LATE_MS = 60 * 60_000;
/** The missed-post probe takes over a claim older than this (a send is long done by then). */
export const PROBE_LEASE_SECONDS = 10 * 60;
/** Web card and override downloads. */
export const FETCH_TIMEOUT_MS = 10_000;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
/** Tries per Discord message (discord.js already waits out most 429s itself). */
const DISCORD_ATTEMPTS = 3;

export const POST_NOW = "post-now";
export const CARD_OVERRIDE = "card-override";

const IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
};
const DISCORD_CDN = new Set(["cdn.discordapp.com", "media.discordapp.net"]);
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MESSAGE_LINK = /^https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/channels\/(\d{17,20})\/(\d{17,20})\/(\d{17,20})$/;

// ---------------------------------------------------------------------------
// Dependencies (a fake clock, sleep and fetch in tests)
// ---------------------------------------------------------------------------

export type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

export interface ScheduleDeps {
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  fetch?: FetchLike;
  /** A fresh board evidence read before the card (evidenceSync.ts refreshEvidenceForCard); never throws. */
  refreshEvidence?: (rt: ElementalRuntime) => Promise<void>;
}

export interface Env {
  rt: ElementalRuntime;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  fetch: FetchLike;
  refreshEvidence: (rt: ElementalRuntime) => Promise<void>;
}

const DEPS = new WeakMap<ElementalRuntime, ScheduleDeps>();

export function envFor(rt: ElementalRuntime, deps: ScheduleDeps = DEPS.get(rt) ?? {}): Env {
  return {
    rt,
    now: deps.now ?? Date.now,
    sleep: deps.sleep ?? realSleep,
    fetch: deps.fetch ?? ((input, init) => fetch(input, init)),
    refreshEvidence: deps.refreshEvidence ?? ((r) => refreshEvidenceForCard(r)),
  };
}

function reasonOf(error: unknown): string {
  if (error instanceof ElementalError) return `el:${error.code}`;
  if (error instanceof ElementalDbError) return `SQLSTATE ${error.sqlstate}`;
  if (error instanceof DiscordAPIError) return `discord ${error.code} (${error.status})`;
  const e = error as { status?: number; name?: string } | null;
  return e?.status ? `status ${e.status}` : e?.name ?? "error";
}

// ---------------------------------------------------------------------------
// Data: the island and the totals (numbers, element keys and project names only)
// ---------------------------------------------------------------------------

interface Island {
  plots: ElementalPlotInput[];
  legend: LegendRow[];
  /** Live teams whose lantern is lit (first real tester logged), with their team id: the digest's candidates. */
  lit: (FirstFacts & { teamId: string })[];
}

function count(value: unknown): number {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** elemental_bot_island_state(edition): live teams. Discord ids never come back from it. */
async function loadIsland(env: Env, settings: ElementalSettings): Promise<Island> {
  const rows = await env.rt.api.rows<Record<string, unknown>>("elemental_bot_island_state", settings.edition);
  const legend = legendRows(rows);
  const bySlot = new Map(rows.map((r) => [r.slot, r]));
  const plots = legend.map((l): ElementalPlotInput => {
    const r = bySlot.get(l.slot) ?? {};
    return {
      slot: l.slot,
      element: l.element,
      counted: count(r.counted),
      lit: r.lit === true,
      badges: Array.isArray(r.badges) ? r.badges.length : 0,
      // The team's project name, drawn on its plot in place of the number (Big, 2026-12-05).
      name: l.projectName,
    };
  });
  const lit = legend.flatMap((l) => {
    const r = bySlot.get(l.slot) ?? {};
    return r.lit === true && isUuid(r.team_id) ? [{ teamId: r.team_id, slot: l.slot, element: l.element, projectName: l.projectName }] : [];
  });
  return { plots, legend, lit };
}

/** What elemental_bot_totals returns. */
export interface Totals {
  helped: number;
  helped_today: number;
  checked_in: number;
  teams_total: number;
  top_element: ElementKey | null;
  levels: Partial<Record<ElementKey, number>>;
  teams: Partial<Record<ElementKey, number>>;
}

function perElement(value: unknown): Partial<Record<ElementKey, number>> {
  const src = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return Object.fromEntries(ELEMENT_KEYS.map((e) => [e, count(src[e])])) as Partial<Record<ElementKey, number>>;
}

export function normalizeTotals(raw: unknown): Totals {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    helped: count(r.helped),
    helped_today: count(r.helped_today),
    checked_in: count(r.checked_in),
    teams_total: count(r.teams_total),
    top_element: isElementKey(r.top_element) ? r.top_element : null,
    levels: perElement(r.levels),
    teams: perElement(r.teams),
  };
}

export function healthSettings(settings: ElementalSettings): HealthSettings {
  return { healing_enabled: settings.healingEnabled, heal_per_team: settings.healPerTeam, heal_steps: settings.healSteps };
}

/** healthFor's input from elemental_bot_totals: filled board columns (levels) and live teams per element. */
export function healthTotalsFrom(totals: Pick<Totals, "levels" | "teams">): HealthTotals {
  return Object.fromEntries(ELEMENT_KEYS.map((e) => [e, { counted: totals.levels[e] ?? 0, teams: totals.teams[e] ?? 0 }])) as HealthTotals;
}

/** The same tally from the island's plots (as the web island page counts it). */
export function healthTotalsOfPlots(plots: readonly ElementalPlotInput[]): HealthTotals {
  const levels: Partial<Record<ElementKey, number>> = {};
  const teams: Partial<Record<ElementKey, number>> = {};
  for (const p of plots) {
    levels[p.element] = (levels[p.element] ?? 0) + p.counted;
    teams[p.element] = (teams[p.element] ?? 0) + 1;
  }
  return healthTotalsFrom({ levels, teams });
}

/**
 * Bai Jamjuree Bold on @napi-rs/canvas for the team names on the plots
 * (lib/elemental/island/names.ts); undefined when the canvas module cannot
 * load, and the pictures show plot numbers instead.
 */
export function islandNames(): NameFont | undefined {
  try {
    const lib = canvasLib();
    return { createCanvas: (w, h) => lib.createCanvas(w, h), family: FONT };
  } catch {
    return undefined;
  }
}

/** The landscape island PNG for Discord, or null (logged) when it cannot be drawn. */
export function islandPng(plots: readonly ElementalPlotInput[], health: ElementHealth): Buffer | null {
  try {
    return renderIsland(buildElementalScene(plots), { layout: "landscape", health, names: islandNames() }).png;
  } catch (error) {
    console.error(`[elemental] schedule: island not drawn (${(error as Error)?.name ?? "error"})`);
    return null;
  }
}

/**
 * GIFs take a second or two to draw and a day's posts often draw the same
 * island: the last few are kept, keyed by everything that goes into them.
 */
const GIF_MEMO = new Map<string, Buffer>();
const GIF_MEMO_SIZE = 4;
function memoGif(inputs: unknown, draw: () => Buffer): Buffer {
  const key = JSON.stringify(inputs);
  const hit = GIF_MEMO.get(key);
  if (hit) return hit;
  const gif = draw();
  GIF_MEMO.set(key, gif);
  while (GIF_MEMO.size > GIF_MEMO_SIZE) GIF_MEMO.delete(GIF_MEMO.keys().next().value!);
  return gif;
}

/**
 * The island GIF in the web's own look (webIsland.ts); when that cannot be
 * drawn (the canvas module failed to load, say), the same island with the
 * bot's plain tiles. Throws only when neither can be drawn.
 */
function islandGif(scene: Parameters<typeof renderElementalGif>[0], base: Parameters<typeof renderElementalGif>[1]): Buffer {
  const options = { ...base, names: base.names ?? islandNames() };
  try {
    return renderWebIslandGif(scene, options).gif;
  } catch (error) {
    console.error(`[elemental] schedule: web-look island not drawn, using plain tiles (${(error as Error)?.name ?? "error"}: ${(error as Error)?.message?.slice(0, 120) ?? ""})`);
    return renderElementalGif(scene, options).gif;
  }
}

/**
 * The moving landscape island for Discord (a GIF, like the main SHIFT server's),
 * with the plaza's campfire; the still PNG when the GIF cannot be drawn; null
 * (logged) when neither can.
 */
export function islandImage(plots: readonly ElementalPlotInput[], health: ElementHealth): Img | null {
  try {
    const data = memoGif(["island", plots, health], () => islandGif(buildElementalScene(plots), { layout: "landscape", health, campfire: 0 }));
    return { data, contentType: "image/gif" };
  } catch (error) {
    console.error(`[elemental] schedule: island GIF not drawn, using the PNG (${(error as Error)?.name ?? "error"})`);
  }
  const png = islandPng(plots, health);
  return png ? { data: png, contentType: "image/png" } : null;
}

// ---------------------------------------------------------------------------
// Images: override, web card, pixel card
// ---------------------------------------------------------------------------

interface Img {
  data: Buffer;
  contentType: string;
}

async function download(env: Env, url: string, opts: { discordOnly?: boolean; init?: RequestInit } = {}): Promise<Img | null> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && parsed.hostname === "localhost")) return null;
  if (opts.discordOnly && !DISCORD_CDN.has(parsed.hostname)) return null;
  try {
    const res = await env.fetch(parsed, { ...opts.init, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!res.ok || !IMAGE_TYPES[type] || Number(res.headers.get("content-length") ?? 0) > MAX_IMAGE_BYTES) return null;
    const data = Buffer.from(await res.arrayBuffer());
    return data.length > 0 && data.length <= MAX_IMAGE_BYTES ? { data, contentType: type } : null;
  } catch {
    return null;
  }
}

export function messageLink(guildId: string, channelId: string, messageId: string): string {
  return `https://discord.com/channels/${guildId}/${channelId}/${messageId}`;
}

/**
 * That day's card_override image, or null. A Discord message link (what
 * /el card-override stores) is fetched again for a fresh attachment URL, since
 * Discord's CDN links expire; any other https URL is downloaded as it is.
 */
export async function overrideImage(env: Env, settings: ElementalSettings, day: string): Promise<Img | null> {
  const o = settings.cardOverride;
  if (!o || o.day !== day) return null;
  const link = MESSAGE_LINK.exec(o.url);
  if (!link) return download(env, o.url);
  if (link[1] !== settings.guildId) return null;
  try {
    const message = (await env.rt.client.rest.get(Routes.channelMessage(link[2], link[3]))) as {
      attachments?: { url?: string; content_type?: string }[];
    } | null;
    const att = (message?.attachments ?? []).find((a) => typeof a.url === "string" && (!a.content_type || IMAGE_TYPES[a.content_type]));
    return att?.url ? download(env, att.url, { discordOnly: true }) : null;
  } catch (error) {
    console.error(`[elemental] schedule: card override not read (${reasonOf(error)})`);
    return null;
  }
}

/** The web card (E24): GET ELEMENTAL_CARD_URL?edition=&day= with the secret header, 10 s. Null on anything but a PNG. */
export async function webCard(env: Env, settings: ElementalSettings, day: string): Promise<Img | null> {
  const { cardUrl, cardSecret } = env.rt.env;
  if (!cardUrl || !cardSecret) return null;
  const url = new URL(cardUrl);
  url.searchParams.set("edition", settings.edition);
  url.searchParams.set("day", day);
  const img = await download(env, url.toString(), {
    init: {
      headers: { "x-elemental-card-secret": cardSecret, authorization: `Bearer ${cardSecret}`, accept: "image/png" },
      redirect: "error",
    },
  });
  if (!img || img.contentType !== "image/png" || !img.data.subarray(0, 8).equals(PNG_SIGNATURE)) {
    console.error("[elemental] schedule: web card unavailable, using the pixel card");
    return null;
  }
  return img;
}

/**
 * The board's width next to the landscape map: the map's own aspect ratio
 * (1600 x 1152, the country map) at the board's fixed height (600), about
 * 833 px. Discord lays a message's two images side by side at one height, so
 * with the same shape both show whole and their edges line up. At 833 px the
 * element bars and the top three's two-line names still fit (checked by render).
 */
export const CARD_BOARD_WIDTH = Math.round((BOARD_HEIGHT * elementalLayout("landscape").width) / elementalLayout("landscape").height);

/** A generated image Discord would refuse (over MAX_IMAGE_BYTES) counts as not drawn. */
function fits(img: Img | null): Img | null {
  return img && img.data.length > 0 && img.data.length <= MAX_IMAGE_BYTES ? img : null;
}

/**
 * The card's map: the landscape island in the web's look, as the 19:55
 * campfire post draws it, with tonight's health and one campfire figure (and
 * one stroller) per team checked in today. The still PNG when the GIF cannot
 * be drawn.
 */
function cardMap(island: Pick<Island, "plots">, totals: Totals, settings: ElementalSettings): Img | null {
  const health = healthFor(healthTotalsFrom(totals), healthSettings(settings));
  try {
    const gif = fits({
      data: memoGif(["card-map", island.plots, health, totals.checked_in], () =>
        islandGif(buildElementalScene(island.plots), { layout: "landscape", health, campfire: totals.checked_in, visitors: totals.checked_in })
      ),
      contentType: "image/gif",
    });
    if (gif) return gif;
    console.error("[elemental] schedule: card map GIF too big, using the PNG");
  } catch (error) {
    console.error(`[elemental] schedule: card map GIF not drawn, using the PNG (${(error as Error)?.name ?? "error"})`);
  }
  const png = islandPng(island.plots, health);
  return fits(png ? { data: png, contentType: "image/png" } : null);
}

/**
 * The card's numbers: the leaderboard (board.ts) as a still PNG, CARD_BOARD_WIDTH
 * wide. Its top three show each team's project name (from the same
 * island_state rows as the legend), or the plot number when the name is empty.
 */
function cardBoard(island: CardIsland, totals: Totals): Img | null {
  try {
    const names = new Map((island.legend ?? []).map((l) => [l.slot, l.projectName]));
    const board = drawBoard(
      {
        labels: SCHEDULE.board,
        helped: totals.helped,
        helpedToday: totals.helped_today,
        checkedIn: totals.checked_in,
        teamsTotal: totals.teams_total,
        levels: totals.levels,
        teams: totals.teams,
        plots: island.plots.map((p) => ({ ...p, name: names.get(p.slot) ?? "" })),
      },
      CARD_BOARD_WIDTH
    );
    return fits({ data: encodePng(board.px, board.width, board.height), contentType: "image/png" });
  } catch (error) {
    console.error(`[elemental] schedule: card board not drawn (${(error as Error)?.name ?? "error"})`);
    return null;
  }
}

/** What the card draws from the island: the plots, and the legend rows for the board's team names. */
export type CardIsland = Pick<Island, "plots"> & { legend?: readonly LegendRow[] };

/**
 * The nightly card's files, in this order: the map (card-map.gif, the moving
 * landscape island, or its still PNG) then the numbers (card-board.png, the
 * leaderboard). When either cannot be drawn, the one still pixel card
 * (card.png) instead, so the numbers never go out without the island. When
 * even that fails, the map alone if it drew (the caption still carries every
 * number as text), else no picture: never the board without an island.
 */
export function cardFiles(island: CardIsland, totals: Totals, settings: ElementalSettings): FileOut[] {
  const map = cardMap(island, totals, settings);
  const board = cardBoard(island, totals);
  if (map && board) return [file("card-map", map, SCHEDULE.cardMapAlt), file("card-board", board, SCHEDULE.cardBoardAlt)];
  const pixel = fits(pixelCard(island, totals, settings));
  if (pixel) return [file("card", pixel, SCHEDULE.cardAlt)];
  return map ? [file("card-map", map, SCHEDULE.cardMapAlt)] : [];
}

function pixelCard(island: Pick<Island, "plots">, totals: Totals, settings: ElementalSettings): Img | null {
  try {
    const data = cardPng({
      island: {
        plots: buildElementalScene(island.plots).plots,
        health: healthFor(healthTotalsFrom(totals), healthSettings(settings)),
        names: islandNames(),
      },
      helped: totals.helped,
      checkedIn: totals.checked_in,
      topElement: totals.top_element,
      levels: totals.levels,
    });
    return { data, contentType: "image/png" };
  } catch (error) {
    console.error(`[elemental] schedule: pixel card not drawn (${(error as Error)?.name ?? "error"})`);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

export interface FileOut {
  name: string;
  data: Buffer;
  contentType: string;
  description?: string;
}

/** One Discord message of a post, claimed on its own. */
export interface Part {
  kind: string;
  key: string;
  /** Discord's enforced nonce (at most 25 characters). */
  nonce: string;
  channelId: string | null;
  content: string;
  files: FileOut[];
  /** Buttons under the message (the nudge's check-in button). */
  components?: APIActionRowComponent<APIButtonComponent>[];
  /**
   * The digest only: teams that may be new first testers. Each is claimed as
   * its bell right before the send; the content is rendered with the ones
   * this post won, and their claims are marked with the post's outcome.
   */
  firsts?: { candidates: readonly (FirstFacts & { teamId: string })[]; render: (fresh: readonly FirstFacts[]) => string };
}

/** The bell's claim kind (bell.ts BELL_KIND; schedule.test.ts holds them equal). */
export const FIRST_KIND = "bell";

/**
 * A first-tester claim is retaken after this long if the process died between
 * the claim and the mark (Grok review): the team is then named the next night
 * instead of never.
 */
export const FIRST_LEASE_SECONDS = 15 * 60;

/**
 * The digest's new first testers: claims each candidate's bell (with a lease)
 * and returns the content with the ones won, plus their keys to mark after the
 * send. A claim that errors is marked failed (a no-op when it never landed),
 * and a render that throws releases every team it won before rethrowing. A
 * part without firsts is returned as it is.
 */
async function claimFirsts(env: Env, guildId: string, part: Part): Promise<{ content: string; keys: string[] }> {
  if (!part.firsts) return { content: part.content, keys: [] };
  const won: (FirstFacts & { teamId: string })[] = [];
  for (const c of part.firsts.candidates) {
    try {
      if (await env.rt.api.call<boolean>("elemental_bot_post_claim", guildId, FIRST_KIND, c.teamId, FIRST_LEASE_SECONDS)) won.push(c);
    } catch (error) {
      console.error(`[elemental] schedule: a first-tester claim failed (${reasonOf(error)})`);
      await mark(env, guildId, FIRST_KIND, c.teamId, "failed");
    }
  }
  const keys = won.map((c) => c.teamId);
  try {
    return { content: part.firsts.render(won), keys };
  } catch (error) {
    await markFirsts(env, guildId, keys, "failed", null);
    throw error;
  }
}

async function markFirsts(env: Env, guildId: string, keys: readonly string[], status: "sent" | "failed", messageId: string | null): Promise<void> {
  for (const key of keys) await mark(env, guildId, FIRST_KIND, key, status, status === "sent" ? messageId : null);
}

/** A short stable tag of the guild (FNV-1a, base 36, at most 7 characters). */
function guildTag(guildId: string): string {
  let h = 0x811c9dc5;
  for (let k = 0; k < guildId.length; k++) {
    h ^= guildId.charCodeAt(k);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/**
 * Discord checks an enforced nonce against every message the same author
 * (this bot) sent in the past few minutes, in any channel or guild. The guild
 * tag keeps the real and rehearsal guilds' posts of the same day apart, so
 * neither swallows the other's. At most 2 + 2 + 7 + 8 + 2 = 21 characters.
 */
function nonceFor(guildId: string, abbr: string, day: string, index = ""): string {
  return `el${abbr}${guildTag(guildId)}${day.replace(/-/g, "")}${index}`.slice(0, 25);
}

function file(name: string, img: Img, description: string): FileOut {
  return { name: `${name}.${IMAGE_TYPES[img.contentType] ?? "png"}`, data: img.data, contentType: img.contentType, description };
}

function campfireParts(settings: ElementalSettings, day: string, island: Island, img: Img | null): Part[] {
  const g = settings.guildId;
  const channelId = settings.channels.campfire ?? settings.channels.news ?? null;
  const teams = island.legend.length;
  const parts: Part[] = [
    {
      kind: PART_KIND.campfire,
      key: day,
      nonce: nonceFor(g, "ci", day),
      channelId,
      content: teams ? SCHEDULE.campfireHeader(teams) : SCHEDULE.campfireEmpty,
      files: img ? [file("island", img, SCHEDULE.islandAlt)] : [],
    },
  ];
  const legend = buildLegend(island.legend);
  if (legend.kind === "file") {
    parts.push({
      kind: PART_KIND.legend,
      key: `${day}#file`,
      nonce: nonceFor(g, "lg", day, "f"),
      channelId,
      content: legend.summary,
      files: [{ name: legend.file.name, data: legend.file.data, contentType: "text/plain; charset=utf-8" }],
    });
  } else {
    legend.messages.forEach((content, i) =>
      parts.push({ kind: PART_KIND.legend, key: `${day}#${i}`, nonce: nonceFor(g, "lg", day, String(i)), channelId, content, files: [] })
    );
  }
  return parts;
}

interface NudgeRow {
  team_id: string;
  slot: number;
  channel_id: string;
}

/** The nudge's button: the same check-in as /checkin (features/tester.ts ACTIONS.checkin). */
export function checkinButtonRow(): APIActionRowComponent<APIButtonComponent> {
  return {
    type: ComponentType.ActionRow,
    components: [{ type: ComponentType.Button, style: ButtonStyle.Primary, custom_id: cid(TESTER_ACTIONS.checkin), label: SCHEDULE.nudgeButton }],
  };
}

/** One line per live team channel with no check-in that day (no /checkin, /tester, lesson or board edit). Mentions nobody. */
async function nudgeParts(env: Env, settings: ElementalSettings, day: string): Promise<Part[]> {
  const rows = await env.rt.api.rows<NudgeRow>("elemental_bot_teams_to_nudge", settings.guildId, day);
  return rows
    .filter((r) => isSnowflake(r.channel_id))
    .map((r) => ({
      kind: PART_KIND.nudge,
      key: `${day}#${r.team_id}`,
      nonce: nonceFor(settings.guildId, "nd", day, String(r.slot)),
      channelId: r.channel_id,
      content: SCHEDULE.nudge,
      files: [],
      components: [checkinButtonRow()],
    }));
}

/** Builds a post's messages. Reads the database; never sends. */
export async function buildParts(env: Env, settings: ElementalSettings, kind: NowKind, day: string): Promise<Part[]> {
  const news = settings.channels.news ?? null;
  if (kind === "nudge") return nudgeParts(env, settings, day);
  if (kind === "card" || kind === "demo") {
    // The trees and the element levels are the boards' evidence: read the boards once more first
    // (at most CARD_REFRESH_TIMEOUT_MS; on failure the card draws the stages stored up to 10 minutes ago).
    await env.refreshEvidence(env.rt).catch(() => undefined);
    const [rawTotals, island] = await Promise.all([env.rt.api.call<unknown>("elemental_bot_totals", settings.edition, day), loadIsland(env, settings)]);
    const totals = normalizeTotals(rawTotals);
    // One image from staff (that day's override) or the web card goes out as
    // it is (card.<ext>); otherwise the map and the numbers as two files.
    const img = (await overrideImage(env, settings, day)) ?? (await webCard(env, settings, day));
    const files = img ? [file("card", img, SCHEDULE.cardAlt)] : cardFiles(island, totals, settings);
    const caption: CaptionTotals = {
      helped: totals.helped,
      helpedToday: totals.helped_today,
      checkedIn: totals.checked_in,
      teamsTotal: totals.teams_total,
      topElement: totals.top_element,
      levels: totals.levels,
      // The goal number: teams whose board has all 7 columns written (the island's full-grown trees).
      fullBoards: island.plots.filter((p) => p.counted >= MAX_STAGE).length,
    };
    const demo = kind === "demo";
    if (!demo && newsDigestOn(env.rt.env, settings.guildId)) {
      const stats = {
        day,
        teamsTotal: totals.teams_total,
        withTester: island.lit.length,
        checkedIn: totals.checked_in,
        fullBoards: caption.fullBoards ?? 0,
        levels: totals.levels,
      };
      return [
        {
          kind: PART_KIND.card,
          key: day,
          nonce: nonceFor(settings.guildId, "cd", day),
          channelId: news,
          content: NEWS.digest(stats, []),
          files,
          firsts: { candidates: island.lit, render: (fresh) => NEWS.digest(stats, fresh) },
        },
      ];
    }
    return [
      {
        kind: demo ? PART_KIND.demo : PART_KIND.card,
        key: day,
        nonce: nonceFor(settings.guildId, demo ? "dd" : "cd", day),
        channelId: news,
        content: demo ? SCHEDULE.demo(caption) : SCHEDULE.caption(caption),
        files,
      },
    ];
  }

  const island = await loadIsland(env, settings);
  const health = healthFor(healthTotalsOfPlots(island.plots), healthSettings(settings));
  if (kind === "opening") {
    const img = (await overrideImage(env, settings, day)) ?? islandImage(island.plots, health);
    return [
      {
        kind: PART_KIND.opening,
        key: day,
        nonce: nonceFor(settings.guildId, "op", day),
        channelId: news,
        content: SCHEDULE.opening(settings.channels.start_here ?? null),
        files: img ? [file("island", img, SCHEDULE.islandAlt)] : [],
      },
    ];
  }

  const campfire = campfireParts(settings, day, island, islandImage(island.plots, health));
  if (kind === "legend") return campfire;
  return [
    {
      kind: PART_KIND.call,
      key: day,
      nonce: nonceFor(settings.guildId, "ca", day),
      channelId: news,
      content: SCHEDULE.call(settings.channels.campfire ?? null),
      files: [],
    },
    ...campfire,
  ];
}

/** POSTs one message (nonce enforced, no mentions). Resolves with its id, or null when Discord gave none. */
async function postMessage(env: Env, part: Part, nonce: string): Promise<string | null> {
  if (!part.channelId) throw new ElementalError("no_channel");
  const body: RESTPostAPIChannelMessageJSONBody = {
    content: part.content,
    allowed_mentions: { parse: [] },
    nonce,
    enforce_nonce: true,
    ...(part.components?.length ? { components: part.components } : {}),
    ...(part.files.length ? { attachments: part.files.map((f, id) => ({ id, filename: f.name, ...(f.description ? { description: f.description } : {}) })) } : {}),
  };
  const channelId = part.channelId;
  const files = part.files.map((f) => ({ name: f.name, data: f.data, contentType: f.contentType }));
  const sent = (await withRetry(() => env.rt.client.rest.post(Routes.channelMessages(channelId), { body, ...(files.length ? { files } : {}) }), {
    maxAttempts: DISCORD_ATTEMPTS,
    sleep: env.sleep,
  })) as { id?: unknown } | null;
  return isSnowflake(sent?.id) ? sent.id : null;
}

type Outcome = "sent" | "skip" | "failed";

async function mark(env: Env, guildId: string, kind: string, key: string, status: "sent" | "failed", messageId: string | null = null): Promise<void> {
  try {
    await env.rt.api.call("elemental_bot_post_mark", guildId, kind, key, status, messageId);
  } catch (error) {
    console.error(`[elemental] schedule: ${kind} not marked ${status} (${reasonOf(error)})`);
  }
}

/** Claims and sends one part. 'skip' when it is sent or held elsewhere. */
async function sendClaimedPart(env: Env, guildId: string, part: Part): Promise<Outcome> {
  const claimed = await env.rt.api.call<boolean>("elemental_bot_post_claim", guildId, part.kind, part.key, null);
  if (!claimed) return "skip";
  let keys: string[] = [];
  let messageId: string | null;
  try {
    const claimedFirsts = await claimFirsts(env, guildId, part);
    keys = claimedFirsts.keys;
    messageId = await postMessage(env, { ...part, content: claimedFirsts.content }, part.nonce);
  } catch (error) {
    console.error(`[elemental] schedule: ${part.kind} not sent (${reasonOf(error)})`);
    await mark(env, guildId, part.kind, part.key, "failed");
    await markFirsts(env, guildId, keys, "failed", null);
    return "failed";
  }
  await mark(env, guildId, part.kind, part.key, "sent", messageId);
  await markFirsts(env, guildId, keys, "sent", messageId);
  return "sent";
}

/**
 * One scheduled post, once: the group claim, then each part. Returns 'skip'
 * when another poller holds or finished it.
 */
export async function runScheduledPost(env: Env, settings: ElementalSettings, kind: PostKind, day: string): Promise<Outcome> {
  const guildId = settings.guildId;
  const claimed = await env.rt.api.call<boolean>("elemental_bot_post_claim", guildId, GROUP_KIND[kind], day, null);
  if (!claimed) return "skip";
  let outcome: Outcome = "sent";
  try {
    const parts = await buildParts(env, settings, kind, day);
    for (const part of parts) {
      if ((await sendClaimedPart(env, guildId, part)) === "failed") outcome = "failed";
    }
  } catch (error) {
    console.error(`[elemental] schedule: ${kind} not built (${reasonOf(error)})`);
    outcome = "failed";
  }
  await mark(env, guildId, GROUP_KIND[kind], day, outcome === "sent" ? "sent" : "failed");
  return outcome;
}

/** Where staff notes go: the staff mirror channel, else #reports (as join.ts staffAlert). */
export function staffChannel(settings: ElementalSettings): string | null {
  return settings.channels.mirror ?? settings.channels.reports ?? null;
}

/**
 * 15 minutes after a post's time. 'done': the post went (or is going out
 * now); 'noted': this call sent the one staff note; 'already': another poller
 * holds the note; 'failed': the note could not be sent (retried next poll).
 * Probes the group with a lease; see the file comment.
 */
export async function checkMissed(env: Env, settings: ElementalSettings, kind: PostKind, day: string, time: string): Promise<"done" | "noted" | "already" | "failed"> {
  const guildId = settings.guildId;
  const api = env.rt.api;
  const unsent = await api.call<boolean>("elemental_bot_post_claim", guildId, GROUP_KIND[kind], day, PROBE_LEASE_SECONDS);
  if (!unsent) return "done";
  // Release at once: the poller sends what is still missing on its next tick.
  await mark(env, guildId, GROUP_KIND[kind], day, "failed");
  const key = `${kind}:${day}`;
  const mine = await api.call<boolean>("elemental_bot_post_claim", guildId, MISSED_KIND, key, null);
  if (!mine) return "already";
  const channelId = staffChannel(settings);
  const host = roleId(settings, "host");
  try {
    if (!channelId) throw new ElementalError("no_staff_channel");
    const content = `${host ? `<@&${host}> ` : ""}${SCHEDULE.missed(SCHEDULE.postName[kind], day, time, settings.channels.news ?? null)}`;
    const sent = (await withRetry(
      () =>
        env.rt.client.rest.post(Routes.channelMessages(channelId), {
          body: { content, allowed_mentions: { parse: [], roles: host ? [host] : [] } },
        }),
      { maxAttempts: DISCORD_ATTEMPTS, sleep: env.sleep }
    )) as { id?: unknown } | null;
    await mark(env, guildId, MISSED_KIND, key, "sent", isSnowflake(sent?.id) ? sent.id : null);
    return "noted";
  } catch (error) {
    console.error(`[elemental] schedule: missed-post note for ${kind} not sent (${reasonOf(error)})`);
    await mark(env, guildId, MISSED_KIND, key, "failed");
    return "failed";
  }
}

// ---------------------------------------------------------------------------
// The poller
// ---------------------------------------------------------------------------

export interface Scheduler {
  /** One poll of every guild. */
  tick(): Promise<void>;
  /** One poll of one guild. */
  tickGuild(guildId: string): Promise<void>;
  start(): void;
  stop(): Promise<void>;
}

function endOfDay(day: string): number {
  return atBangkok(addBangkokDays(day, 1), "00:00").getTime();
}

export function createScheduler(rt: ElementalRuntime, deps: ScheduleDeps = {}): Scheduler {
  DEPS.set(rt, deps);
  const env = envFor(rt, deps);
  /** Posts this poller finished (or found finished), and missed checks it settled. */
  const done = new Set<string>();
  const checked = new Set<string>();
  const running = new Map<string, Promise<void>>();
  const logged = new Set<string>();
  let timer: ReturnType<typeof setInterval> | null = null;
  let stopped = false;

  function logOnce(key: string, line: string): void {
    if (logged.has(key)) return;
    logged.add(key);
    console.error(line);
  }

  async function pollGuild(guildId: string): Promise<void> {
    const settings = await rt.settings.get(guildId);
    if (!settings) return;
    const now = env.now();
    const day = bangkokDay(now);
    if (!settings.schedule[day]) return;
    for (const kind of POST_KINDS) {
      const due = scheduledAt(settings.schedule as unknown as ElementalSchedule, day, TIME_FIELD[kind]);
      if (!due || now < due.getTime()) continue;
      const id = `${guildId}|${settings.edition}|${kind}|${day}`;
      const windowEnd = kind === "call" ? Math.min(due.getTime() + CALL_LATE_MS, endOfDay(day)) : endOfDay(day);
      try {
        if (!done.has(id) && now < windowEnd) {
          // The nudge goes to team channels, so only it needs no news channel.
          if (kind !== "nudge" && !settings.channels.news) {
            logOnce(`news|${guildId}`, `[elemental] schedule: no news channel set; ${kind} waits`);
          } else if ((await runScheduledPost(env, settings, kind, day)) === "sent") {
            done.add(id);
          }
        }
        // Probe until settled. A 'done' probe means sent OR held by a claim
        // younger than the lease (another poller, or one that crashed mid-send),
        // so it settles nothing: the next tick probes again, and once a dead
        // claim passes the lease the probe takes it over and the post goes.
        if (!checked.has(id) && !done.has(id) && now >= due.getTime() + MISSED_AFTER_MS && now < endOfDay(day)) {
          const result = await checkMissed(env, settings, kind, day, bangkokTime(due));
          if (result === "noted" || result === "already") checked.add(id);
        }
      } catch (error) {
        console.error(`[elemental] schedule: ${kind} check failed (${reasonOf(error)})`);
      }
    }
  }

  function tickGuild(guildId: string): Promise<void> {
    // One poll per guild at a time: a slow web card in one guild never delays the other.
    const busy = running.get(guildId);
    if (busy) return busy;
    const run = pollGuild(guildId)
      .catch((error) => console.error(`[elemental] schedule poll failed (${reasonOf(error)})`))
      .finally(() => running.delete(guildId));
    running.set(guildId, run);
    return run;
  }

  async function tick(): Promise<void> {
    if (stopped) return;
    await Promise.all(rt.env.guildIds.map(tickGuild));
  }

  return {
    tick,
    tickGuild,
    start() {
      if (timer || stopped) return;
      void tick();
      timer = setInterval(() => void tick(), POLL_MS);
      timer.unref?.();
    },
    async stop() {
      stopped = true;
      if (timer) clearInterval(timer);
      timer = null;
      await Promise.all([...running.values()]);
    },
  };
}

// ---------------------------------------------------------------------------
// Host tools
// ---------------------------------------------------------------------------

export interface PostNowResult {
  sent: number;
  failed: number;
  channelId: string | null;
}

/**
 * /el post-now: builds and sends the post now, without its part claims (staff
 * asked, so it goes even if the scheduled one already went). Before sending it
 * claims that day's scheduled slot (the scheduler's own group claim: kind
 * sch_<post>, key = Bangkok day) and marks it sent afterwards, so the poller
 * skips it, whether its time has passed or not: students never see the same
 * post twice. If a message fails, the slot is marked failed and the poller
 * sends the post again at (or after) its time. The legend alone is only part
 * of the call, so it claims nothing.
 */
export async function postNow(env: Env, settings: ElementalSettings, kind: NowKind, day: string): Promise<PostNowResult> {
  const parts = await buildParts(env, settings, kind, day);
  const group = kind === "legend" ? null : GROUP_KIND[kind];
  // False when the poller already sent it (or is sending it now): nothing to stop.
  const claimed = group ? await env.rt.api.call<boolean>("elemental_bot_post_claim", settings.guildId, group, day, null) : false;
  const stamp = env.now().toString(36);
  let sent = 0;
  let failed = 0;
  for (const [i, part] of parts.entries()) {
    let keys: string[] = [];
    try {
      const claimedFirsts = await claimFirsts(env, settings.guildId, part);
      keys = claimedFirsts.keys;
      const messageId = await postMessage(env, { ...part, content: claimedFirsts.content }, `elnow${stamp}${i}`.slice(0, 25));
      await markFirsts(env, settings.guildId, keys, "sent", messageId);
      sent += 1;
    } catch (error) {
      console.error(`[elemental] post-now ${kind}: a message failed (${reasonOf(error)})`);
      await markFirsts(env, settings.guildId, keys, "failed", null);
      failed += 1;
    }
  }
  if (group && claimed) await mark(env, settings.guildId, group, day, failed === 0 ? "sent" : "failed");
  return { sent, failed, channelId: parts[0]?.channelId ?? null };
}

/**
 * /el card-override: keeps the image in the staff channel and stores that
 * message's link (Discord's CDN links expire; the message can be re-read for a
 * fresh one), or the attachment URL when there is no staff channel. No image
 * clears the override. It applies to that day's opening post and card only.
 */
export async function setCardOverride(
  env: Env,
  ctx: Pick<ElCtx, "guildId" | "userId" | "settings">,
  day: string,
  image: { url: string; contentType: string | null; size: number } | null
): Promise<string> {
  const api = env.rt.api;
  if (!image) {
    await api.call("elemental_bot_settings_set", ctx.guildId, ctx.userId, { card_override: null });
    env.rt.settings.invalidate(ctx.guildId);
    return SCHEDULE.overrideCleared;
  }
  const type = (image.contentType ?? "").split(";")[0].trim().toLowerCase();
  if (!IMAGE_TYPES[type] || image.size > MAX_IMAGE_BYTES) return SCHEDULE.overrideBadImage;
  const staff = staffChannel(ctx.settings);
  let url = image.url;
  let fragile = true;
  if (staff) {
    const img = await download(env, image.url, { discordOnly: true });
    if (!img) return SCHEDULE.overrideFailed;
    try {
      const messageId = await postMessage(
        env,
        { kind: "override", key: day, nonce: "", channelId: staff, content: SCHEDULE.overrideKept(day), files: [file("override", img, SCHEDULE.islandAlt)] },
        `elov${env.now().toString(36)}`
      );
      if (!messageId) return SCHEDULE.overrideFailed;
      url = messageLink(ctx.guildId, staff, messageId);
      fragile = false;
    } catch (error) {
      console.error(`[elemental] card-override: image not kept (${reasonOf(error)})`);
      return SCHEDULE.overrideFailed;
    }
  }
  if (!/^https:\/\/\S+$/.test(url) || url.length > 1000) return SCHEDULE.overrideFailed;
  try {
    await api.call("elemental_bot_settings_set", ctx.guildId, ctx.userId, { card_override: { day, url } });
  } catch (error) {
    if (error instanceof ElementalError && error.code === "bad_patch") return SCHEDULE.overrideFailed;
    throw error;
  }
  env.rt.settings.invalidate(ctx.guildId);
  return fragile ? SCHEDULE.overrideSetFragile(day) : SCHEDULE.overrideSet(day);
}

const STAFF_SUBCOMMANDS: APIApplicationCommandSubcommandOption[] = [
  {
    type: ApplicationCommandOptionType.Subcommand,
    name: POST_NOW,
    description: SCHEDULE.postNowDescription.slice(0, 100),
    options: [
      {
        type: ApplicationCommandOptionType.String,
        name: "kind",
        description: SCHEDULE.postNowKind.slice(0, 100),
        required: true,
        choices: NOW_KINDS.map((k) => ({ name: SCHEDULE.postName[k].slice(0, 100), value: k })),
      },
    ],
  },
  {
    type: ApplicationCommandOptionType.Subcommand,
    name: CARD_OVERRIDE,
    description: SCHEDULE.overrideDescription.slice(0, 100),
    options: [
      { type: ApplicationCommandOptionType.Attachment, name: "image", description: SCHEDULE.overrideImage.slice(0, 100), required: false },
      { type: ApplicationCommandOptionType.String, name: "day", description: SCHEDULE.overrideDay.slice(0, 100), required: false, min_length: 10, max_length: 10 },
    ],
  },
];

function isNowKind(value: unknown): value is NowKind {
  return typeof value === "string" && (NOW_KINDS as readonly string[]).includes(value);
}

export const feature: ElementalFeature = {
  name: "schedule",
  staffSubcommands: STAFF_SUBCOMMANDS,
  commandHandlers: {
    // Host only (an empty gate: Host always passes, nobody else does).
    [`el ${POST_NOW}`]: {
      gate: [],
      async run(i, ctx) {
        const kind = i.options.getString("kind", true);
        if (!isNowKind(kind)) return say(i, SCHEDULE.postNowFailed(""));
        const env = envFor(ctx.rt);
        const result = await postNow(env, ctx.settings, kind, bangkokDay(env.now()));
        const name = SCHEDULE.postName[kind as SchedulePostName];
        if (kind === "nudge") return say(i, SCHEDULE.nudgeNowDone(result.sent, result.failed));
        await say(i, result.failed === 0 && result.channelId ? SCHEDULE.postNowDone(name, result.channelId) : SCHEDULE.postNowFailed(name));
      },
    },
    [`el ${CARD_OVERRIDE}`]: {
      gate: [],
      async run(i, ctx) {
        const env = envFor(ctx.rt);
        const dayOption = i.options.getString("day")?.trim();
        const day = dayOption || bangkokDay(env.now());
        if (!isBangkokDay(day)) return say(i, SCHEDULE.overrideBadDay);
        const att = i.options.getAttachment("image");
        const text = await setCardOverride(env, ctx, day, att ? { url: att.url, contentType: att.contentType, size: att.size } : null);
        await say(i, text);
      },
    },
  },
  start(rt) {
    const scheduler = createScheduler(rt, DEPS.get(rt));
    scheduler.start();
    // The database watchdog posts its notes where the missed-post note goes (dbWatch.ts).
    const stopDbWatch = startDbWatch(rt, { channelFor: staffChannel });
    // The daily usage chart at 22:00 goes to the same channel (usageReport.ts).
    const stopUsageReport = startUsageReport(rt, { channelFor: staffChannel });
    // Each team's filled board columns, the island's tree stage, every 10 minutes (evidenceSync.ts).
    const stopEvidenceSync = startEvidenceSync(rt);
    return () => {
      stopEvidenceSync();
      stopUsageReport();
      stopDbWatch();
      scheduler.stop();
    };
  },
};
