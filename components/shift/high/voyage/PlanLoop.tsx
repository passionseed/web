"use client";

import { useRouter } from "next/navigation";

import { AskScreen, LookRow, Picks } from "@/components/shift/high/loop/Ask";
import { askFlow, LOOK } from "@/components/shift/high/loop/askFlow";
import { LineBox } from "@/components/shift/high/loop/LineBox";
import s from "@/components/shift/high/loop/loop.module.css";
import w from "@/components/shift/high/loop/send.module.css";
import m from "@/components/shift/high/map/map.module.css";
import { CAPTAIN, CIRCLES, circleOf, FIRST_LOOP, guessWords, planetOf, PLANETS, PLANETS_A_LOOP, PROMPTS, PROMPTS_COPY, wayLabel, WAYS } from "@/lib/content/shift-high/voyage";
import { captainsMax, dayName, flyLoop, isGuided, ledBy, LINE_MAX, loopNumber, openLoop, peopleMet, type Plan, planGap, QUESTION_MAX, ROLE_MAX, usedIn, type Voyage } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";

import { BeforeYouGo } from "./BeforeYouGo";
import { Planet } from "./Planet";
import { FixedRow } from "./LoopEntry";
import v from "./voyage.module.css";
import { planKey, useVoyage, useVoyageDraft } from "./VoyageProvider";
import { WeekStrip } from "./WeekStrip";

/** The question and why the team picked it share a screen. */
type Ask = Exclude<keyof Plan, "why">;
type Draft = Omit<Plan, "circle" | "way" | "day"> & { day: Plan["day"] | undefined; circle: Plan["circle"] | undefined; way: Plan["way"] | undefined; at: Ask | typeof LOOK | null };

/** DRAFT */
const WORDS: Record<Exclude<Ask, "guess">, { ask: string; under?: string }> = {
  captains: { ask: "รอบนี้ใครเป็นกัปตัน", under: CAPTAIN.does },
  question: { ask: PROMPTS_COPY.choose },
  way: { ask: "ทำยังไงถึงจะรู้", under: "เลือกวิธีที่ง่ายที่สุด ไม่ต้องสร้างทุกรอบ" },
  planets: { ask: "จะใช้ดาวดวงไหน", under: `เลือก ${PLANETS_A_LOOP.min} ถึง ${PLANETS_A_LOOP.max} ดวง ไปซ้ำได้` },
  circle: { ask: "จะไปหาใคร", under: "ยิ่งเจอเรื่องนี้จริง ยิ่งบอกเราได้เยอะ" },
  role: { ask: "เขาเป็นใคร", under: "ไม่ต้องใส่ชื่อ" },
  day: { ask: "วันไหน" },
};

/** The first loop is picked for the team, so it only writes who, when and its guess. The guess comes last: it is about that person. */
const asksOf = (team: Voyage): Ask[] => (isGuided(team) ? ["captains", "circle", "role", "day", "guess"] : ["captains", "question", "way", "planets", "circle", "role", "day", "guess"]);

function emptyPlan(team: Voyage): Draft {
  const open = openLoop(team);
  if (open) {
    const { captains, question, why, way, planets, guess, circle, role, day } = open;
    return { captains, question, why, way, planets, guess, circle, role, day, at: LOOK };
  }
  const first = isGuided(team);
  // Opens on a named screen: without one, the first answer would jump on before a second captain is picked.
  return { captains: [], question: first ? FIRST_LOOP.question : "", why: "", way: first ? FIRST_LOOP.way : undefined, planets: first ? [...FIRST_LOOP.planets] : [], guess: "", circle: undefined, role: "", day: undefined, at: "captains" };
}

/** One question a screen, then one look. It starts the next loop, or changes the plan of the one being flown. */
export function PlanLoop() {
  const { mine: team, update } = useVoyage();
  const router = useRouter();
  const n = loopNumber(team);
  const open = openLoop(team);
  const flying = open !== undefined;
  const [draft, setDraft] = useVoyageDraft<Draft>(planKey(team), emptyPlan(team));
  const asks = asksOf(team);
  const gapAt = (now: Omit<Draft, "at">, ask: Ask) => planGap(team, now, ask) ?? (ask === "question" ? planGap(team, now, "why") : null);
  const { at, go, answer } = askFlow<Omit<Draft, "at">, Ask>({ draft, setDraft, asksFor: () => asks, gapAt, extras: ["way"] });

  // The guess is fixed once the team has met the person it is about. Someone else needs a new guess.
  const isMet = (role: string, circle = draft.circle) => open?.met === true && role === open.role && circle === open.circle;
  const fixed = isMet(draft.role);
  const newGuess = (role: string, circle = draft.circle) => (open?.met ? { guess: isMet(role, circle) ? open.guess : "" } : {});

  if (at === LOOK) {
    const fly = () => {
      update(team.id, (old) => flyLoop(old, draft as Plan));
      // Only the plan of this one changed: straight back to it. A new loop flies there, and Back from the flight is home, not a form that is done.
      if (open) router.push(VOYAGE_ROUTES.loop);
      else router.replace(VOYAGE_ROUTES.fly);
    };
    return (
      <div className={s.form}>
        <p className={s.soft}>{`รอบที่ ${n}`}</p>
        <h1 className={m.title}>{draft.question}</h1>
        <p className={v.picked}>
          {draft.planets.map((planet) => (
            <span key={planet}>
              <Planet n={planet} size={30} />
              {planetOf(planet).name}
            </span>
          ))}
        </p>
        <ul className={w.look}>
          <LookRow label="กัปตัน" text={draft.captains.join(" และ ")} onEdit={() => go("captains")} />
          {asks.includes("question") && <LookRow label="เรายังเดาอยู่ว่า" text={draft.question} onEdit={() => go("question")} />}
          {asks.includes("planets") && <LookRow label="ดาว" text={draft.planets.map((planet) => planetOf(planet).name).join(", ")} onEdit={() => go("planets")} />}
          <LookRow label="วิธี" text={wayLabel(draft.way)} onEdit={() => go("way")} />
          <LookRow label="ไปหา" text={`${draft.role} (${circleOf(draft.circle)?.label})`} onEdit={() => go("circle")} />
          <LookRow label="วัน" text={dayName(draft.day ?? null)} onEdit={() => go("day")} />
          {fixed ? <FixedRow label="เราเดาว่า" text={draft.guess} /> : <LookRow label="เราเดาว่า" text={draft.guess} onEdit={() => go("guess")} />}
        </ul>
        <button type="button" className={s.main} onClick={fly}>
          {flying ? "ใช้แผนนี้" : "ออกบิน"}
        </button>
      </div>
    );
  }

  const place = asks.indexOf(at);
  // The way of loop 1 is picked for the team, so it is only opened from the last look.
  const back = () => go(place < 0 ? LOOK : (asks[place - 1] ?? at));
  const { ask, under } = at === "guess" ? guessWords(draft.way ?? FIRST_LOOP.way, draft.circle ?? "near", draft.role) : WORDS[at];
  // Picking one of a few goes on by itself.
  const picks = at === "way" || at === "circle";
  return (
    <AskScreen key={at} ask={ask} under={under} place={place} count={asks.length} home={{ href: VOYAGE_ROUTES.sky, label: "ท้องฟ้าของทีม" }} onBack={back} gap={gapAt(draft, at)} onNext={() => answer({})} next={picks ? null : undefined}>
      {at === "captains" && <PickCaptains team={team} chosen={draft.captains} onChange={(captains) => setDraft({ captains })} />}
      {at === "question" && (
        <>
          {/* Tapping one writes it below, where the team makes it its own. */}
          <div className={v.pick}>
            {PROMPTS.map((prompt) => (
              <button key={prompt.ask} type="button" aria-pressed={draft.question === prompt.ask} onClick={() => setDraft({ question: prompt.ask })}>
                <span>
                  {prompt.ask}
                  {prompt.more && <small>{prompt.more}</small>}
                </span>
              </button>
            ))}
          </div>
          <label className={v.field}>
            เขียนเป็นคำถามของทีม
            <LineBox rows={2} max={QUESTION_MAX} value={draft.question} onChange={(e) => setDraft({ question: e.target.value })} />
          </label>
          <label className={v.field}>
            {PROMPTS_COPY.why}
            <LineBox rows={2} max={LINE_MAX} value={draft.why} onChange={(e) => setDraft({ why: e.target.value })} />
          </label>
        </>
      )}
      {at === "way" && <Picks options={WAYS} chosen={draft.way ?? null} onPick={(way) => answer({ way })} />}
      {at === "planets" && <PickPlanets team={team} chosen={draft.planets} onChange={(planets) => setDraft({ planets })} />}
      {at === "guess" && <LineBox aria-label={ask} rows={3} max={LINE_MAX} value={draft.guess} onChange={(e) => setDraft({ guess: e.target.value })} />}
      {at === "circle" && (
        <>
          <PickWho team={team} draft={draft} onPick={(who) => answer({ ...who, ...newGuess(who.role ?? draft.role, who.circle) })} />
          <div className={v.below}>
            <BeforeYouGo />
          </div>
        </>
      )}
      {at === "role" && <LineBox aria-label={ask} rows={1} max={ROLE_MAX} placeholder={circleOf(draft.circle)?.role} value={draft.role} onChange={(e) => setDraft({ role: e.target.value, ...newGuess(e.target.value) })} />}
      {at === "day" && <WeekStrip now={team.now} chosen={draft.day} who={`${draft.circle === "post" ? "โพสต์ถาม" : "ไปหา"}${draft.role}`} onPick={(day) => setDraft({ day })} />}
    </AskScreen>
  );
}

/** People the team has met come first, from its own log. Then who else it could be, real people first. */
function PickWho({ team, draft, onPick }: { team: Voyage; draft: Draft; onPick: (who: Partial<Pick<Plan, "circle" | "role">>) => void }) {
  const met = peopleMet(team);
  const again = met.some(({ circle, role }) => circle === draft.circle && role === draft.role);
  return (
    <div className={`${w.picks} ${v.twoLines}`}>
      {met.map(({ circle, role }) => (
        <button key={`${circle}${role}`} type="button" aria-pressed={draft.circle === circle && draft.role === role} onClick={() => onPick({ circle, role })}>
          {`กลับไปหา${role}`}
          <small className={v.led}>เคยคุยกันแล้ว</small>
        </button>
      ))}
      {CIRCLES.map(({ value, label, like }) => (
        <button key={value} type="button" aria-pressed={!again && draft.circle === value} onClick={() => onPick({ circle: value, role: again ? "" : draft.role })}>
          {label}
          <small className={v.led}>{like}</small>
        </button>
      ))}
    </div>
  );
}

/** Whoever has not led yet comes first. With room for one, a tap swaps the captain. */
function PickCaptains({ team, chosen, onChange }: { team: Voyage; chosen: readonly string[]; onChange: (captains: string[]) => void }) {
  const max = captainsMax(team);
  const people = [...team.people].sort((a, b) => ledBy(team, a).length - ledBy(team, b).length);
  const toggle = (person: string) => onChange(chosen.includes(person) ? chosen.filter((item) => item !== person) : [...chosen, person].slice(-max));
  return (
    <>
      <p className={v.who}>{CAPTAIN.who}</p>
      <div className={`${w.picks} ${v.twoLines}`}>
        {people.map((person) => {
          const led = ledBy(team, person);
          return (
            <button key={person} type="button" aria-pressed={chosen.includes(person)} onClick={() => toggle(person)}>
              {person}
              <small className={v.led}>{led.length > 0 ? `เคยเป็นแล้ว รอบ ${led.join(", ")}` : "ยังไม่เคยเป็น"}</small>
            </button>
          );
        })}
      </div>
      {max > 1 && <p className={s.under}>{`เป็นคู่ได้ ไม่เกิน ${max} คน`}</p>}
    </>
  );
}

/** All seven, always. A planet the team has used says so, and what going further there means once it is picked. */
function PickPlanets({ team, chosen, onChange }: { team: Voyage; chosen: readonly number[]; onChange: (planets: number[]) => void }) {
  const full = chosen.length >= PLANETS_A_LOOP.max;
  const toggle = (n: number) => onChange(chosen.includes(n) ? chosen.filter((item) => item !== n) : [...chosen, n]);
  return (
    <div className={v.pick}>
      {PLANETS.map((planet) => {
        const { n, name } = planet;
        const used = usedIn(team, n).length;
        const on = chosen.includes(n);
        return (
          <button key={n} type="button" aria-pressed={on} disabled={full && !on} onClick={() => toggle(n)}>
            <Planet n={n} size={38} />
            <span>
              {name}
              {on && <small>{used > 0 ? planet.deeper : planet.first}</small>}
              {!on && used > 0 && <small>{`ใช้แล้ว ${used} รอบ`}</small>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
