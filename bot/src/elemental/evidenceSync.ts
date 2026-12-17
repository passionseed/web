import { cleanBoxes, evidenceBoxes, ALL_BOXES } from "../../../lib/elemental/board/evidence";

import { ElementalDbError, ElementalError, type ElementalApi } from "./api";
import type { ElementalRuntime, StopFn } from "./context";

/**
 * The board evidence sync (founder decision 2026-12-06): the island's trees
 * grow with the evidence on each team's board, not with /tester entries.
 *
 * Every EVIDENCE_INTERVAL_MS (and once right before the nightly card is
 * built, refreshEvidence), for each edition the bot's guilds play:
 *   1. read the live teams a page at a time (elemental_bot_evidence_inputs:
 *      the board elements the rule reads, trimmed in SQL, and whether the team
 *      has a counted /tester entry);
 *   2. work out each team's evidence bitmask with the shared rule
 *      (lib/elemental/board/evidence.ts evidenceBoxes, the same rule as the
 *      mentors' evidence view), bit i = EVIDENCE_ZONES[i];
 *   3. write the teams whose bitmask changed (elemental_bot_evidence_set,
 *      which writes only real changes, so a repeat is harmless).
 * The island state then reads counted = filled columns (migration
 * 20261206210000), so the tree stage is min(7, filled columns).
 *
 * Never crashes the bot: every failure is caught and logged as a code. Logs
 * carry counts only, never note text, names or ids (students are minors).
 * Off with ELEMENTAL_EVIDENCE_SYNC=off.
 */

export const EVIDENCE_INTERVAL_MS = 10 * 60_000;
/** First run after start, once the bot has settled. */
export const EVIDENCE_FIRST_RUN_MS = 20_000;
/** How long the card build waits for a fresh read before drawing what is stored. */
export const CARD_REFRESH_TIMEOUT_MS = 45_000;

export const INPUTS_FN = "elemental_bot_evidence_inputs";
export const SET_FN = "elemental_bot_evidence_set";
/** Teams per read: a page of boards stays well under a few MB and the 10 s statement timeout. */
export const PAGE_SIZE = 30;
/** Teams per write (the SQL takes up to 500). */
export const WRITE_BATCH = 200;
/** A guard against a paging loop: 50 pages is 1,500 teams, far over the island's 200 slots. */
const MAX_PAGES = 50;

/** One row of elemental_bot_evidence_inputs. */
export interface EvidenceInputRow {
  team_id: string;
  slot: number;
  /** The bitmask stored now. */
  boxes: number;
  has_tester: boolean;
  /** The board's trimmed elements. */
  elements: unknown;
}

export interface EvidenceSyncResult {
  edition: string;
  teams: number;
  /** Teams whose bitmask differed from the stored one. */
  changed: number;
  /** Rows the database actually wrote. */
  updated: number;
  /** Teams with all seven columns filled after this run. */
  full: number;
  /** Teams whose board could not be read (kept as stored). */
  unreadable: number;
}

/** The team's bitmask from its row, or null when its board cannot be read. */
export function boxesForRow(row: Pick<EvidenceInputRow, "elements" | "has_tester">, nowMs: number = Date.now()): number | null {
  try {
    const elements = Array.isArray(row.elements) ? row.elements : [];
    return evidenceBoxes(elements, row.has_tester === true ? 1 : 0, nowMs);
  } catch {
    return null;
  }
}

function why(error: unknown): string {
  if (error instanceof ElementalError) return error.code;
  if (error instanceof ElementalDbError) return `SQLSTATE ${error.sqlstate}`;
  return error instanceof Error ? error.name : "error";
}

/** One line per edition and run: counts only. */
export function summaryLine(r: EvidenceSyncResult): string {
  return (
    `[elemental] evidence sync ${r.edition}: ${r.teams} teams, ${r.changed} changed, ${r.updated} written, ` +
    `${r.full} with all 7 columns${r.unreadable ? `, ${r.unreadable} boards unreadable (kept)` : ""}`
  );
}

/** Reads every live team of the edition, works out its bitmask and writes the changes. Throws on a database failure. */
export async function syncEdition(api: ElementalApi, edition: string, nowMs: number = Date.now()): Promise<EvidenceSyncResult> {
  const result: EvidenceSyncResult = { edition, teams: 0, changed: 0, updated: 0, full: 0, unreadable: 0 };
  const changes: { team_id: string; boxes: number }[] = [];
  let after = 0;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const rows = await api.rows<EvidenceInputRow>(INPUTS_FN, edition, after, PAGE_SIZE);
    for (const row of rows) {
      result.teams += 1;
      const stored = cleanBoxes(row.boxes);
      const boxes = typeof row.team_id === "string" ? boxesForRow(row, nowMs) : null;
      if (boxes === null) {
        result.unreadable += 1;
        if (stored === ALL_BOXES) result.full += 1;
        continue;
      }
      if (boxes === ALL_BOXES) result.full += 1;
      if (boxes !== stored) changes.push({ team_id: row.team_id, boxes });
    }
    const last = rows.length ? Number(rows[rows.length - 1].slot) : NaN;
    if (rows.length < PAGE_SIZE || !Number.isInteger(last) || last <= after) break;
    after = last;
  }
  result.changed = changes.length;
  for (let i = 0; i < changes.length; i += WRITE_BATCH) {
    const written = await api.call<{ updated?: unknown } | null>(SET_FN, edition, JSON.stringify(changes.slice(i, i + WRITE_BATCH)));
    const n = Number(written?.updated);
    result.updated += Number.isFinite(n) && n > 0 ? n : 0;
  }
  return result;
}

/** One run over every edition the bot's guilds play (each once). Never throws. */
export async function runEvidenceSync(rt: ElementalRuntime, nowMs: () => number = Date.now): Promise<EvidenceSyncResult[]> {
  const editions = new Set<string>();
  for (const guildId of rt.env.guildIds) {
    try {
      const settings = await rt.settings.get(guildId);
      if (settings?.edition) editions.add(settings.edition);
    } catch (error) {
      console.error(`[elemental] evidence sync: settings not read (${why(error)})`);
    }
  }
  const out: EvidenceSyncResult[] = [];
  for (const edition of editions) {
    try {
      const result = await syncEdition(rt.api, edition, nowMs());
      console.log(summaryLine(result));
      out.push(result);
    } catch (error) {
      console.error(`[elemental] evidence sync skipped an edition this run (${why(error)})`);
    }
  }
  return out;
}

/** The run in flight per bot, so the timer and the card build never read the boards twice at once. */
const INFLIGHT = new WeakMap<ElementalRuntime, Promise<EvidenceSyncResult[]>>();

/** Runs the sync now, or joins the run already in flight. Never throws. */
export function refreshEvidence(rt: ElementalRuntime): Promise<EvidenceSyncResult[]> {
  const running = INFLIGHT.get(rt);
  if (running) return running;
  const run = runEvidenceSync(rt)
    .catch(() => [] as EvidenceSyncResult[])
    .finally(() => INFLIGHT.delete(rt));
  INFLIGHT.set(rt, run);
  return run;
}

/**
 * Right before the nightly card reads the island: a fresh read, waited for at
 * most `timeoutMs`. On a timeout or failure the card draws what is stored
 * (at most one interval old). Never throws. Skipped when the sync is off.
 */
export async function refreshEvidenceForCard(rt: ElementalRuntime, timeoutMs: number = CARD_REFRESH_TIMEOUT_MS): Promise<void> {
  if (rt.env.evidenceSync === false) return;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      console.error("[elemental] evidence sync: no fresh read before the card, drawing the stored stages");
      resolve();
    }, timeoutMs);
    (timer as { unref?: () => void }).unref?.();
  });
  try {
    await Promise.race([refreshEvidence(rt).then(() => undefined), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Runs the sync shortly after start and every EVIDENCE_INTERVAL_MS, one run at a time. */
export function startEvidenceSync(rt: ElementalRuntime, opts: { firstRunMs?: number; intervalMs?: number } = {}): StopFn {
  if (rt.env.evidenceSync === false) {
    console.log("[elemental] evidence sync off (ELEMENTAL_EVIDENCE_SYNC=off)");
    return () => undefined;
  }
  const tick = () => void refreshEvidence(rt);
  const first = setTimeout(tick, opts.firstRunMs ?? EVIDENCE_FIRST_RUN_MS);
  first.unref?.();
  const timer = setInterval(tick, opts.intervalMs ?? EVIDENCE_INTERVAL_MS);
  timer.unref?.();
  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
}
