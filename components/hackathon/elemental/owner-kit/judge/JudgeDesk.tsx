"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { COMMENT_MAX, SCORE_FIELDS, SCORE_MAX, scoreCriteria, type JudgeTeam, type ScoreField } from "@/lib/hackathon/elemental/final-score";
import { deskKey, draftTotal, firstOpen, isComplete, nextOpen, sameEntry, type Entry } from "@/lib/hackathon/elemental/judge-desk";

import { RULE } from "../kit-ui";
import { CompareView } from "./CompareView";
import { CriterionBlock } from "./CriterionBlock";
import { TeamRail, type RailState } from "./TeamRail";
import { TeamWork } from "./TeamWork";
import { FOCUS, fine, soft, timeTh, type ElementInfo, type SignedLink } from "./ui";

type Saved = { entry: Entry; at: string };
type Status = { kind: "saving" } | { kind: "error"; message: string };

/** Scores save themselves this long after the last tap; typing a note waits longer. */
const SCORE_DELAY = 500;
const NOTE_DELAY = 1500;
/** After a network or server failure, try again after 10 s, then 20, 40, 60 (the route allows 300 saves an hour). */
const RETRY_MS = [10_000, 20_000, 40_000, 60_000];

/** Worth trying again by itself: no answer, too many saves, or a server error. Not a refusal (locked, not your team). */
class SaveError extends Error {
  constructor(
    message: string,
    readonly retry: boolean
  ) {
    super(message);
  }
}

const fromServer = (t: JudgeTeam): Entry => ({ scores: { ...(t.mine?.scores ?? {}) }, comment: t.mine?.comment ?? "" });
/** The scale is in the key, so a draft typed on the old 1 to 5 scale is never read as 1 to 10. */
const storageKey = (draftKey: string, teamId: string) => `el-judge${SCORE_MAX}:${draftKey}:${teamId}`;

/**
 * A draft in this browser, with `base`: the server's savedAt for the row it
 * was made on top of (null when there was none). Comparing that to the
 * server's savedAt never mixes the laptop clock with the server clock.
 */
type LocalDraft = Entry & { base: string | null };

function readLocal(key: string): LocalDraft | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<LocalDraft>;
    if (!v || typeof v !== "object" || !v.scores || typeof v.scores !== "object") return null;
    return { scores: v.scores, comment: typeof v.comment === "string" ? v.comment : "", base: typeof v.base === "string" ? v.base : null };
  } catch {
    return null;
  }
}

function writeLocal(key: string, entry: Entry | null, base: string | null = null) {
  try {
    if (entry) window.localStorage.setItem(key, JSON.stringify({ scores: entry.scores, comment: entry.comment, base }));
    else window.localStorage.removeItem(key);
  } catch {
    // Private mode or full storage: the draft only lives in this tab.
  }
}

/**
 * The judge desk: one finalist at a time, in pitch order, while the team
 * pitches on Google Meet in the other half of the screen. The design and the
 * cognitive science behind it: docs/hackathon/elemental-judge-desk.md.
 */
export function JudgeDesk({
  teams,
  locked,
  link,
  elements,
  draftKey,
  demo = false,
}: {
  teams: JudgeTeam[];
  locked: boolean;
  link: SignedLink | null;
  elements: ElementInfo;
  draftKey: string;
  /** The demo page: saves stay in this tab, nothing is sent. */
  demo?: boolean;
}) {
  const criteria = useMemo(() => scoreCriteria(), []);
  const [entries, setEntries] = useState<Record<string, Entry>>(() => Object.fromEntries(teams.map((t) => [t.id, fromServer(t)])));
  const [saved, setSaved] = useState<Record<string, Saved | null>>(() =>
    Object.fromEntries(teams.map((t) => [t.id, t.mine ? { entry: fromServer(t), at: t.mine.updatedAt } : null]))
  );
  const [status, setStatus] = useState<Record<string, Status | undefined>>({});
  // A judge coming back mid-session lands on the first team they have not scored.
  const [current, setCurrent] = useState(() => Math.max(0, teams.findIndex((t) => !t.mine)));
  const [view, setView] = useState<"score" | "compare">("score");
  const [active, setActiveState] = useState<ScoreField | null>(() => firstOpen(entries[teams[current].id].scores));
  const deskTop = useRef<HTMLDivElement>(null);

  // Keys can arrive faster than React renders, so the key handler reads these, kept in step with the state.
  const activeRef = useRef(active);
  const currentRef = useRef(current);
  const setActive = useCallback((f: ScoreField | null) => {
    activeRef.current = f;
    setActiveState(f);
  }, []);

  // The save queue runs outside render, so it reads these; every write goes through both.
  const entriesRef = useRef(entries);
  const savedRef = useRef(saved);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const inFlight = useRef(new Set<string>());
  const again = useRef(new Set<string>());
  const attempts = useRef(new Map<string, number>());

  const team = teams[current];
  const entry = entries[team.id];
  const accent = elements[team.element]?.color ?? EL.cream;

  const flush = useCallback(
    async (id: string) => {
      timers.current.delete(id);
      if (locked) return;
      // Ask again after the save in flight, even if this matches the last saved row:
      // the server will hold what is in flight, not that row.
      if (inFlight.current.has(id)) {
        again.current.add(id);
        return;
      }
      const e = entriesRef.current[id];
      const s = savedRef.current[id];
      if (!e || !isComplete(e.scores) || (s && sameEntry(s.entry, e))) {
        if (s && e && sameEntry(s.entry, e)) setStatus((st) => (st[id] ? { ...st, [id]: undefined } : st));
        return;
      }
      inFlight.current.add(id);
      const snapshot: Entry = { scores: { ...e.scores }, comment: e.comment };
      setStatus((st) => ({ ...st, [id]: { kind: "saving" } }));
      try {
        if (demo) {
          await new Promise((r) => setTimeout(r, 300));
          savedRef.current = { ...savedRef.current, [id]: { entry: snapshot, at: new Date().toISOString() } };
          setSaved(savedRef.current);
          setStatus((st) => ({ ...st, [id]: undefined }));
          if (sameEntry(snapshot, entriesRef.current[id])) writeLocal(storageKey(draftKey, id), null);
          return;
        }
        let res: Response;
        try {
          res = await fetch("/api/hackathon/elemental/final-scores", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ teamId: id, scale: SCORE_MAX, scores: snapshot.scores, comment: snapshot.comment, ...(link ? { link } : {}) }),
          });
        } catch {
          throw new SaveError("ส่งคะแนนไม่ได้ เช็กอินเทอร์เน็ต ระบบจะลองใหม่เอง", true);
        }
        const data = (await res.json().catch(() => ({}))) as { savedAt?: string; error?: string };
        if (!res.ok || !data.savedAt) throw new SaveError(data.error || "บันทึกไม่สำเร็จ ลองอีกครั้ง", res.status === 429 || res.status >= 500);
        attempts.current.delete(id);
        savedRef.current = { ...savedRef.current, [id]: { entry: snapshot, at: data.savedAt } };
        setSaved(savedRef.current);
        setStatus((st) => ({ ...st, [id]: undefined }));
        // A draft typed during the save now sits on top of this row.
        const now = entriesRef.current[id];
        writeLocal(storageKey(draftKey, id), sameEntry(snapshot, now) ? null : now, data.savedAt);
      } catch (err) {
        const message = err instanceof Error ? err.message : "บันทึกไม่สำเร็จ ลองอีกครั้ง";
        setStatus((st) => ({ ...st, [id]: { kind: "error", message } }));
        if (err instanceof SaveError && err.retry) {
          const n = attempts.current.get(id) ?? 0;
          attempts.current.set(id, n + 1);
          retryLater.current(id, RETRY_MS[Math.min(n, RETRY_MS.length - 1)]);
        }
      } finally {
        inFlight.current.delete(id);
        if (again.current.delete(id)) void flush(id);
      }
    },
    [demo, draftKey, link, locked]
  );

  // flush retries through schedule, which is made after it.
  const retryLater = useRef<(id: string, delay: number) => void>(() => {});

  const schedule = useCallback(
    (id: string, delay: number) => {
      const old = timers.current.get(id);
      if (old) clearTimeout(old);
      timers.current.set(
        id,
        setTimeout(() => void flush(id), delay)
      );
    },
    [flush]
  );
  useEffect(() => {
    retryLater.current = schedule;
  }, [schedule]);

  const update = useCallback(
    (id: string, change: (e: Entry) => Entry, delay: number) => {
      const next = change(entriesRef.current[id]);
      entriesRef.current = { ...entriesRef.current, [id]: next };
      setEntries(entriesRef.current);
      writeLocal(storageKey(draftKey, id), next, savedRef.current[id]?.at ?? null);
      attempts.current.delete(id);
      schedule(id, delay);
    },
    [draftKey, schedule]
  );

  // A draft left in this browser (a reload mid-pitch) is kept when it was made on
  // top of the row the server still has; if the row changed since (another device,
  // staff), the server wins. Once judging is locked, only what was saved counts.
  useEffect(() => {
    if (locked) return;
    const restored: Record<string, Entry> = {};
    for (const t of teams) {
      const local = readLocal(storageKey(draftKey, t.id));
      if (!local) continue;
      const server = savedRef.current[t.id];
      const entry: Entry = { scores: local.scores, comment: local.comment };
      const onTop = (server?.at ?? null) === local.base;
      if (!onTop || (server && sameEntry(server.entry, entry))) writeLocal(storageKey(draftKey, t.id), null);
      else restored[t.id] = entry;
    }
    if (Object.keys(restored).length === 0) return;
    entriesRef.current = { ...entriesRef.current, ...restored };
    setEntries(entriesRef.current);
    for (const id of Object.keys(restored)) schedule(id, SCORE_DELAY);
    // Once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Warn before leaving while any complete score is not on the server yet (waiting, saving or failed).
  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      const unsent = Object.entries(entriesRef.current).some(([id, en]) => {
        const s = savedRef.current[id];
        return isComplete(en.scores) && (!s || !sameEntry(s.entry, en));
      });
      if (!locked && (unsent || inFlight.current.size > 0)) e.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [locked]);

  const goTo = useCallback(
    (index: number) => {
      const i = Math.min(teams.length - 1, Math.max(0, index));
      const t = teams[i];
      const leaving = teams[currentRef.current].id;
      const pending = timers.current.get(leaving);
      if (pending) {
        clearTimeout(pending);
        void flush(leaving);
      }
      currentRef.current = i;
      setCurrent(i);
      setView("score");
      setActive(firstOpen(entriesRef.current[t.id].scores));
      const top = deskTop.current;
      if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: "start" });
    },
    [flush, setActive, teams]
  );

  const score = useCallback(
    (field: ScoreField, value: number) => {
      if (locked) return;
      const id = teams[currentRef.current].id;
      const after = { ...entriesRef.current[id].scores, [field]: value };
      update(id, (e) => ({ ...e, scores: { ...e.scores, [field]: value } }), SCORE_DELAY);
      setActive(nextOpen(after, field));
    },
    [locked, setActive, teams, update]
  );

  // 1 to 9 and 0 (for 10) score the open criterion, up and down pick one, left and right change team.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) return;
      const k = deskKey(e.code, e.key);
      if (!k) return;
      const open = activeRef.current;
      if (k.kind === "team") {
        e.preventDefault();
        goTo(currentRef.current + k.delta);
      } else if (view === "score" && k.kind === "criterion") {
        e.preventDefault();
        const at = open ? SCORE_FIELDS.indexOf(open) : k.delta === 1 ? -1 : SCORE_FIELDS.length;
        setActive(SCORE_FIELDS[Math.min(SCORE_FIELDS.length - 1, Math.max(0, at + k.delta))]);
      } else if (view === "score" && k.kind === "score" && open) {
        e.preventDefault();
        score(open, k.value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, score, setActive, view]);

  const stateOf = useCallback(
    (id: string): RailState => {
      if (status[id]?.kind === "error") return "error";
      const e = entries[id];
      const s = saved[id];
      if (s && isComplete(e.scores) && sameEntry(s.entry, e)) return "saved";
      if (isComplete(e.scores)) return "pending";
      return SCORE_FIELDS.some((f) => e.scores[f] !== undefined) || e.comment.trim() ? "draft" : "empty";
    },
    [entries, saved, status]
  );

  // Scored means the server has exactly what is on screen.
  const scoredCount = teams.filter((t) => {
    const s = saved[t.id];
    return s !== null && sameEntry(s.entry, entries[t.id]);
  }).length;
  const failed = teams.filter((t) => status[t.id]?.kind === "error").length;
  const allDone = scoredCount === teams.length;
  const total = draftTotal(entry.scores);
  const st = status[team.id];
  const sv = saved[team.id];
  const dirty = !sv || !sameEntry(sv.entry, entry);
  const last = current === teams.length - 1;

  let saveLine: string;
  if (locked) saveLine = sv ? `คะแนนที่ให้ไว้ บันทึกเมื่อ ${timeTh(sv.at)} น.` : "ไม่ได้ให้คะแนนทีมนี้";
  else if (st?.kind === "saving") saveLine = "กำลังบันทึก…";
  else if (!isComplete(entry.scores)) saveLine = SCORE_FIELDS.some((f) => entry.scores[f] !== undefined) ? "ยังไม่ครบ 4 ข้อ จึงยังไม่ส่ง (เก็บไว้ในเครื่องนี้)" : "";
  else if (dirty) saveLine = "รอบันทึก…";
  else saveLine = sv ? `บันทึกแล้ว ${timeTh(sv.at)} น.` : "";

  return (
    <div ref={deskTop} className="mt-6 scroll-mt-0" style={{ fontFamily: EL_FONT.body }}>
      <TeamRail teams={teams} current={current} stateOf={stateOf} elements={elements} scoredCount={scoredCount} failed={failed} view={view} onPick={goTo} onView={setView} />

      {locked && (
        <p className="mt-6 px-4 py-3 text-[16px]" style={{ border: `1px solid ${EL.flame}`, color: EL.cream, fontWeight: 300 }} role="status">
          ทีมงานปิดการให้คะแนนแล้ว ดูคะแนนที่ให้ไว้ได้ แต่แก้ไม่ได้
        </p>
      )}

      {view === "compare" ? (
        <CompareView
          teams={teams}
          entryOf={(id) => entries[id]}
          elements={elements}
          onOpen={(id) => goTo(teams.findIndex((t) => t.id === id))}
        />
      ) : (
        <section className="mt-6" aria-label={`ให้คะแนน ${team.label}`}>
          <TeamWork team={team} n={current + 1} of={teams.length} accent={accent} elementTh={elements[team.element]?.th ?? team.element} />

          <label className="mt-6 block">
            <span className="flex flex-wrap items-baseline gap-x-2 text-[16px]" style={{ fontWeight: 500 }}>
              โน้ตระหว่างฟัง
              <span className="text-[14px]" style={{ ...fine, fontWeight: 300 }}>
                ไม่บังคับ ทีมงานเท่านั้นที่เห็น
              </span>
            </span>
            <textarea
              value={entry.comment}
              maxLength={COMMENT_MAX}
              rows={3}
              disabled={locked}
              placeholder="จดสิ่งที่เห็นจริง เช่น ใครได้ลองใช้ ผู้ใช้พูดว่าอะไร ตัวเลขที่ทีมบอก"
              onChange={(e) => {
                const comment = e.target.value;
                update(team.id, (en) => ({ ...en, comment }), NOTE_DELAY);
              }}
              className={`mt-2 block w-full resize-y bg-transparent px-3 py-2 text-[16px] leading-[1.55] outline-none placeholder:opacity-50 ${FOCUS}`}
              style={{ border: RULE, color: EL.cream, fontWeight: 300 }}
            />
          </label>

          <div className="mt-8">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pb-3">
              <h3 className="text-[16px]" style={{ fontWeight: 500 }}>
                ให้คะแนน 4 ข้อ
              </h3>
              <p className="text-[14px]" style={soft}>
                เทียบกับเกณฑ์ ไม่ใช่เทียบกับทีมก่อนหน้า
              </p>
            </div>
            {/* min-w-0: a fieldset is otherwise as wide as its longest unwrapped line. */}
            <fieldset disabled={locked} className="min-w-0">
              <legend className="sr-only">ให้คะแนน {team.label}</legend>
              {criteria.map(({ field, criterion }, i) => (
                <CriterionBlock
                  key={`${team.id}-${field}`}
                  index={i}
                  criterion={criterion}
                  value={entry.scores[field]}
                  open={active === field && !locked}
                  accent={accent}
                  disabled={locked}
                  onOpen={() => setActive(field)}
                  onScore={(v) => score(field, v)}
                />
              ))}
            </fieldset>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4 py-5" style={{ borderTop: RULE }}>
            <div>
              {total === null ? (
                <p className="text-[15px]" style={soft}>
                  ให้ครบ 4 ข้อ แล้วจะเห็นคะแนนรวม
                </p>
              ) : (
                <p className="text-[15px]" style={soft}>
                  คะแนนรวม{" "}
                  <span className="text-[28px]" style={{ fontFamily: EL_FONT.mono, color: EL.cream }}>
                    {total}
                  </span>{" "}
                  / 100
                </p>
              )}
              <p role="status" aria-live="polite" className="mt-1 min-h-[1.5em] text-[14px]" style={{ color: dirty && isComplete(entry.scores) ? EL.flameLight : EL.creamSoft, fontWeight: 300 }}>
                {st?.kind === "error" ? "" : saveLine}
              </p>
            </div>
          </div>

          {st?.kind === "error" && (
            <div className="flex flex-wrap items-center gap-3 px-4 py-3" style={{ border: `1px solid ${EL.flame}` }} role="alert">
              <span className="text-[16px]" style={{ color: EL.cream, fontWeight: 300 }}>
                {st.message}
              </span>
              <button type="button" onClick={() => void flush(team.id)} className={`min-h-10 px-4 text-[15px] ${FOCUS}`} style={{ backgroundColor: EL.cream, color: EL.char }}>
                ลองอีกครั้ง
              </button>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => goTo(current - 1)}
              disabled={current === 0}
              className={`min-h-12 px-5 text-[16px] disabled:opacity-40 ${FOCUS}`}
              style={{ border: RULE, color: EL.cream }}
            >
              ← ทีมก่อนหน้า
            </button>
            {last ? (
              <button type="button" onClick={() => setView("compare")} className={`min-h-12 px-6 text-[16px] ${FOCUS}`} style={{ backgroundColor: EL.cream, color: EL.char, fontWeight: 500 }}>
                เทียบทุกทีม →
              </button>
            ) : (
              <button
                type="button"
                onClick={() => goTo(current + 1)}
                className={`min-h-12 px-6 text-[16px] ${FOCUS}`}
                style={isComplete(entry.scores) ? { backgroundColor: EL.cream, color: EL.char, fontWeight: 500 } : { border: RULE, color: EL.cream }}
              >
                ทีมถัดไป →
              </button>
            )}
          </div>

          {allDone && !locked && (
            <p className="mt-6 text-[15px]" style={soft}>
              ให้คะแนนครบทุกทีมแล้ว ลองกด “เทียบทุกทีม” ดูภาพรวมก่อนทีมงานปิดการให้คะแนน
            </p>
          )}

          <p className="mt-8 hidden text-[13px] sm:block" style={{ ...fine, fontFamily: EL_FONT.mono }}>
            แป้นลัด: 1 ถึง 9 และ 0 (= 10) ให้คะแนนข้อที่เปิดอยู่ · ↑ ↓ เลือกข้อ · ← → เปลี่ยนทีม
          </p>
        </section>
      )}
    </div>
  );
}
