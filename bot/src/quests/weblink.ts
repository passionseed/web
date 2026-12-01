import { ButtonBuilder, ButtonStyle } from "discord.js";

/**
 * The island on the website (/shift/island): the bot's link button to it.
 * The website is the game; the bot only opens the door. The URL comes from
 * the environment alone, read when a card is drawn: never a Discord id or
 * anything a student typed.
 */

/** The island page on the website, appended to NEXT_PUBLIC_SITE_URL. */
export const ISLAND_WEB_PATH = "/shift/island";

/** The link button's label. */
export const ISLAND_LINK_LABEL = "🌐 เปิดเกาะบนเว็บ";
/** The guide page's link button (DRAFT for the Thai review). */
export const GUIDE_LINK_LABEL = "📖 คู่มือเกาะ";
/** The quest board's link button, on the bot's quest card (DRAFT for the Thai review). */
export const BOARD_LINK_LABEL = "🌐 กระดานบนเว็บ";
/** The island page's query that opens its quest board sheet (app/shift/island/page.tsx). */
export const BOARD_QUERY = "at=board";
/** The web review page's link button, on the bot's review card: photos and peer checks (DRAFT for the Thai review). */
export const REVIEW_LINK_LABEL = "🌐 ดูงานบนเว็บ";

/** Discord's limit for a link button's URL. */
const MAX_URL = 512;

/**
 * The only hosts allowed over plain http, and only with
 * SHIFT_ISLAND_URL_ALLOW_HTTP=1: Discord may refuse a link button it does
 * not accept, which would fail the whole card, so http is never the default.
 */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/** Whitespace or control characters: Discord would refuse the button. */
const UNSAFE = /[\s\u0000-\u001f\u007f]/;

/**
 * The island page's address: SHIFT_ISLAND_URL as it is, else
 * NEXT_PUBLIC_SITE_URL (trailing slashes trimmed) + /shift/island. null when
 * neither is set, or the address is not a plain https URL (http only for
 * localhost and 127.0.0.1, and only with SHIFT_ISLAND_URL_ALLOW_HTTP=1),
 * carries a login, or is longer than Discord takes.
 * A SHIFT_ISLAND_URL that is set but refused gives null, not the fallback.
 */
export function islandWebUrl(env: NodeJS.ProcessEnv = process.env): string | null {
  const explicit = env.SHIFT_ISLAND_URL?.trim();
  const site = env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  const candidate = explicit || (site ? `${site}${ISLAND_WEB_PATH}` : "");
  if (!candidate || candidate.length > MAX_URL || UNSAFE.test(candidate)) return null;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  const local = env.SHIFT_ISLAND_URL_ALLOW_HTTP === "1" && url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname);
  if (url.protocol !== "https:" && !local) return null;
  if (url.username || url.password || !url.hostname) return null;
  // A site address with a query or a fragment would swallow the appended path.
  if (!explicit && (url.search || url.hash || !url.pathname.endsWith(ISLAND_WEB_PATH))) return null;
  return candidate;
}

/** The guide page under the island's address, or null when the island has none (or carries a query). */
export function islandGuideUrl(env: NodeJS.ProcessEnv = process.env): string | null {
  const base = islandWebUrl(env);
  if (!base) return null;
  const url = new URL(base);
  if (url.search || url.hash) return null;
  url.pathname = `${url.pathname.replace(/\/+$/, "")}/guide`;
  return url.toString();
}

/**
 * The island page opened on its quest board (?at=board), or null when the
 * island has no address, or its address already carries a query or a fragment.
 */
export function islandBoardUrl(env: NodeJS.ProcessEnv = process.env): string | null {
  const base = islandWebUrl(env);
  if (!base) return null;
  const url = new URL(base);
  if (url.search || url.hash) return null;
  const board = `${base}?${BOARD_QUERY}`;
  return board.length > MAX_URL ? null : board;
}

/** The daily fact DM's query (20261130120000): the island opens on today's step and knows the visit came from the DM. */
export const TODAY_QUERY = "do=today&src=reminder";
/** The daily fact DM's link button (Thai reviewed 2026-11-30; it opens บันทึกวันนี้ through ?do=today). */
export const TODAY_LINK_LABEL = "🌐 เปิดเกาะ";

/**
 * The island page opened on today's step from the daily DM
 * (?do=today&src=reminder), or null when the island has no address, or its
 * address already carries a query or a fragment.
 */
export function islandTodayUrl(env: NodeJS.ProcessEnv = process.env): string | null {
  const base = islandWebUrl(env);
  if (!base) return null;
  const url = new URL(base);
  if (url.search || url.hash) return null;
  const today = `${base}?${TODAY_QUERY}`;
  return today.length > MAX_URL ? null : today;
}

/** The daily DM's one button, or null when no address is configured. */
export function todayLinkButton(env: NodeJS.ProcessEnv = process.env, label: string = TODAY_LINK_LABEL): ButtonBuilder | null {
  const url = islandTodayUrl(env);
  return url ? new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(url).setLabel(label) : null;
}

/** "🌐 กระดานบนเว็บ" opening the island's quest board, or null when no address is configured. */
export function boardLinkButton(env: NodeJS.ProcessEnv = process.env, label: string = BOARD_LINK_LABEL): ButtonBuilder | null {
  const url = islandBoardUrl(env);
  return url ? new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(url).setLabel(label) : null;
}

/** "📖 คู่มือเกาะ" opening the guide page, or null when no address is configured. */
export function guideLinkButton(env: NodeJS.ProcessEnv = process.env, label: string = GUIDE_LINK_LABEL): ButtonBuilder | null {
  const url = islandGuideUrl(env);
  return url ? new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(url).setLabel(label) : null;
}

/** "🌐 เปิดเกาะบนเว็บ" (or another label) opening the island page, or null when no address is configured. */
export function islandLinkButton(env: NodeJS.ProcessEnv = process.env, label: string = ISLAND_LINK_LABEL): ButtonBuilder | null {
  const url = islandWebUrl(env);
  return url ? new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(url).setLabel(label) : null;
}

const SUBMISSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The web review page of one submission (/shift/island/review/<id>, schema
 * 14), or null when the island has no address, its address carries a query
 * or a fragment, or the id is not a submission id.
 */
export function reviewWebUrl(submissionId: string, env: NodeJS.ProcessEnv = process.env): string | null {
  if (!SUBMISSION_ID.test(submissionId)) return null;
  const base = islandWebUrl(env);
  if (!base) return null;
  const url = new URL(base);
  if (url.search || url.hash) return null;
  url.pathname = `${url.pathname.replace(/\/+$/, "")}/review/${submissionId.toLowerCase()}`;
  const href = url.toString();
  return href.length > MAX_URL ? null : href;
}

/** "🌐 ดูงานบนเว็บ" opening a submission's web review page, or null when no address is configured. */
export function reviewLinkButton(
  submissionId: string,
  env: NodeJS.ProcessEnv = process.env,
  label: string = REVIEW_LINK_LABEL,
): ButtonBuilder | null {
  const url = reviewWebUrl(submissionId, env);
  return url ? new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(url).setLabel(label) : null;
}
