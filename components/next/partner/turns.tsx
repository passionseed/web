"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Meet, Problem, Project, Sketch, Tool } from "@/lib/next/types";
import { useWorld } from "@/lib/next/world/store";
import { addDays, dayOf, thaiAgo, thaiDay } from "@/lib/next/world/dates";
import { nicksOf, personOf, teamOf } from "@/lib/next/world/select";
import { readable, whyNotText } from "@/lib/next/world/text";
import { meetChoices } from "@/lib/next/world/actions/partner";
import { annoyance } from "@/lib/next/problems/content";
import { DAYS_NEEDED, beforeAfter, markOn } from "@/lib/next/problems/count";
import { EMPTY_DRAFT, saveDraft } from "@/lib/next/problems/draft";
import { DECLINE_WHY, decideWhy, sketchWhy, textOf, trialLines } from "@/lib/next/problems/reasons";
import type { Turn } from "@/lib/next/problems/turn";
import { cn } from "@/lib/utils";
import { ringPath } from "../calendar/ring";
import { ConfirmLines } from "../proof/ConfirmLines";
import { NewLine } from "../proof/NewLine";
import { CountDay } from "./CountDay";
import { TellOwner } from "./Tips";
import { UseToday } from "./UseToday";
import { PRIMARY, QUIET, Answers, Choices, Lead, Missing, Primary, Quiet, Title, Trouble, WordsField } from "./parts";
import styles from "./owner.module.css";

type Of<Kind extends Turn["kind"]> = Extract<Turn, { kind: Kind }>;

/** Runs an action and keeps the reason when it's refused. */
function useAct() {
  const { act } = useWorld();
  const [trouble, setTrouble] = useState("");
  const run: typeof act = (...args) => {
    const result = act(...args);
    setTrouble(result.ok ? "" : result.why);
    return result;
  };
  return { run, trouble };
}

const meetWords = (meet: Meet) => `วัน${thaiDay(meet.date)} ${meet.time}\u00a0น.`;
export const thingHref = (project: Project) => `/next/tool/${project.id}`;
/** The owner may have picked the paper idea: then it's looked at, not opened. */
const openWords = (tool: Tool) => `${tool.paper ? "ดูใบ" : "เปิดใช้"} ${tool.title}`;

/** What a team has finished before, in the words their partners confirmed. */
function PastWork({ teamId }: { teamId: string }) {
  const { world } = useWorld();
  const projects = new Set(world.projects.filter((project) => project.teamId === teamId).map((project) => project.id));
  const lines = world.evidence.filter((line) => projects.has(line.projectId) && line.kind === "decision").slice(-2).reverse();
  if (!lines.length) return <p>ยังไม่เคยทำให้ใครมาก่อน เรื่องนี้จะเป็นงานแรก</p>;
  return (
    <ul className={styles.past}>
      {lines.map((line) => <li key={line.id}>{line.what}</li>)}
    </ul>
  );
}

/**
 * A yes is a day the owner picks. Anything softer is a polite no, so there is no
 * "maybe" here, and an unanswered request simply lapses once its day has passed.
 */
export function AskedTurn({ turn, problem }: { turn: Of<"asked">; problem: Problem }) {
  const { world, me } = useWorld();
  const { run, trouble } = useAct();
  const { request } = turn;
  const days = [request.meet, ...meetChoices(world, problem).filter((meet) => meet.date !== request.meet.date)].sort((a, b) => a.date.localeCompare(b.date));
  const [dayAt, setDay] = useState<string | null>(null);
  const [notNow, setNotNow] = useState(false);
  const day = dayAt === null ? null : days[Number(dayAt)];
  const team = teamOf(world, request.teamId);
  const staff = personOf(world, request.check?.byId);
  const guess = me ? readable(request.guess, world, me.id) : "";
  const why = me ? readable(request.why, world, me.id) : "";

  function book(meet: Meet) {
    // The day the team asked for has been checked. Another day goes past our team once more.
    if (meet === request.meet) run("answerRequest", { requestId: request.id, answer: "yes" });
    else run("answerRequest", { requestId: request.id, answer: "otherTime", meet });
  }
  return (
    <>
      <Title>{`${team?.name}|อยากมาช่วยเรื่องนี้`}</Title>
      <div className={styles.letter}>
        <p>{request.ask === "watch20" ? "ขอมาดูตอนทำงานจริง 20 นาที" : "ขอคุยด้วย 10 นาที"} ไม่ต้องเตรียมอะไรให้</p>
        {guess && <p>พวกเราเดาว่า {guess}</p>}
        <p>{[request.whyLine, why].filter(Boolean).join(" ")}</p>
        <p className={styles.signed}>{nicksOf(world, team?.memberIds ?? [])}</p>
      </div>
      <Choices legend="ให้มาวันไหนดี" value={dayAt} onChange={setDay} options={days.map((meet, index) => ({ id: String(index), text: meetWords(meet) }))} />
      <Trouble>{trouble}</Trouble>
      <Primary disabled={!day} onClick={() => day && book(day)}>{day ? `ได้เลย มาวัน${thaiDay(day.date)}` : "เลือกวันก่อน"}</Primary>
      <Quiet aria-expanded={notNow} onClick={() => setNotNow(!notNow)}>ยังไม่สะดวก</Quiet>
      {notNow && (
        <div className={styles.reveal}>
          <Answers legend="บอกได้ ไม่บอกก็ได้" options={DECLINE_WHY}
            onAnswer={(id) => run("answerRequest", { requestId: request.id, answer: "no", reason: textOf(DECLINE_WHY, id) })} />
        </div>
      )}
      <Lead>ไม่ตอบก็ไม่เป็นไร เลยวันแล้วเราถือว่ายังไม่สะดวก ไม่มีใครตาม</Lead>
      <div className={styles.facts}>
        <h2>ที่ทีมนี้เคยทำ</h2>
        <PastWork teamId={request.teamId} />
        <p>{staff ? `${staff.nick}จากทีมงานตรวจให้แล้ว และจะไปด้วย ` : ""}ทีมนักเรียนจะไม่ขอเงิน ไม่ให้เซ็นอะไร และไม่ขอข้อมูลลูกค้า</p>
      </div>
    </>
  );
}

/** A finger drawing, as the team drew it. Crossed out by the owner's pen when it can't work here. */
export function SketchPaper({ sketch, crossed }: { sketch: Sketch; crossed?: boolean }) {
  return (
    <span className={cn(styles.sketch, crossed && styles.crossed)}>
      <svg viewBox="0 0 300 220" role="img" aria-label={`แบบ: ${sketch.label}`}>
        {sketch.strokes.map((stroke, index) => (
          <polyline key={index} points={stroke.points.join(" ")} strokeWidth={stroke.width} />
        ))}
        {crossed && <path className={styles.cross} pathLength={1} d="M28 30C110 78 190 140 274 194M270 26C196 84 106 146 30 198" />}
      </svg>
      <span>{sketch.label}</span>
    </span>
  );
}

/** The owner taps the one they'd use; the pen crosses out the other. Why not is what the team learns from. */
export function SketchTurn({ turn }: { turn: Of<"sketches"> }) {
  const { world } = useWorld();
  const { run, trouble } = useAct();
  const { project } = turn;
  const [wantId, setWant] = useState<string | null>(null);
  const [whyId, setWhy] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const other = wantId ? project.sketches.find((sketch) => sketch.id !== wantId) : undefined;
  const reasons = sketchWhy(other?.form);
  return (
    <>
      <Title>แบบไหน|ใช้ที่นี่ได้จริง</Title>
      <Lead>{teamOf(world, project.teamId)?.name}วาดมาสองแบบ แตะแบบที่อยากใช้ เขาจะทำแบบนั้นมาให้</Lead>
      <div className={styles.sketches} role="radiogroup" aria-label="แบบที่อยากใช้">
        {project.sketches.map((sketch) => (
          <button key={sketch.id} type="button" role="radio" aria-checked={wantId === sketch.id} onClick={() => { setWant(sketch.id); setWhy(null); }}>
            <SketchPaper sketch={sketch} crossed={other?.id === sketch.id} />
          </button>
        ))}
      </div>
      {other && (
        <div className={styles.reveal}>
          <Choices legend="อีกแบบใช้ไม่ได้เพราะอะไร" value={whyId} options={reasons} onChange={setWhy} />
          <WordsField label="อยากบอกอะไรอีกไหม (ไม่ใส่ก็ได้)" value={note} onChange={setNote} hint="ทีมงานอ่านก่อนส่งต่อ" problem={whyNotText(note)} />
          <Trouble>{trouble}</Trouble>
          <Missing>{!whyId && "เลือกเหตุผลสักข้อก่อน"}</Missing>
          <Primary disabled={!whyId} onClick={() => run("answerSketch", { projectId: project.id, cannotUseId: other.id, whyId: whyId!, why: textOf(reasons, whyId!), note })}>
            เอาแบบนี้
          </Primary>
        </div>
      )}
    </>
  );
}

/** One real day, on a day the owner picks. Longer is there for someone who asks for it. */
export function AgreeTurn({ turn }: { turn: Of<"agree"> }) {
  const { world } = useWorld();
  const { run, trouble } = useAct();
  const { project, handover } = turn;
  const [start, setStart] = useState<string | null>(null);
  const [days, setDays] = useState("1");
  const [lineId, setLine] = useState<string | null>(null);
  const agreeMissing = start ? !lineId && "เหลือบอกว่าเห็นอะไรถึงจะใช้ต่อ" : "เลือกวันที่จะลองก่อน";
  const today = dayOf(world.now);
  const starts = [0, 1, 2, 3].map((ahead) => {
    const day = addDays(today, ahead);
    return { id: day, text: ahead < 2 ? thaiAgo(day, world.now) : `วัน${thaiDay(day)}` };
  });
  return (
    <>
      <Title>{handover.version > 1 ? "แก้มาให้แล้ว |ลองอีกทีไหม" : `${teamOf(world, project.teamId)?.name}|เอาของมาให้ลอง`}</Title>
      <Lead>{handover.whatToTry}</Lead>
      <Link href={thingHref(project)} className={QUIET}>เปิดดูก่อน: {handover.tool.title}</Link>
      <Choices legend="ลองวันไหนดี" as="chips" value={start} options={starts} onChange={setStart} />
      <Choices legend="ลองกี่วัน" as="chips" value={days} options={[{ id: "1", text: "วันเดียวพอ" }, { id: "5", text: "5 วัน" }]} onChange={(id) => { setDays(id); setLine(null); }} />
      <Lead>วันเดียวก็รู้ว่าใช้ได้ไหม ถ้าอยากเทียบตัวเลขก่อนกับหลังด้วย เลือก 5 วัน</Lead>
      <Choices legend="เห็นอะไรถึงจะใช้ต่อ" value={lineId} options={trialLines(Number(days))} onChange={setLine} />
      <Lead>ไม่ดีก็เลิกได้เลย ไม่มีค่าใช้จ่าย</Lead>
      <Trouble>{trouble}</Trouble>
      <Missing>{agreeMissing}</Missing>
      <Primary
        disabled={!start || !lineId}
        onClick={() => run("agreeTrial", { projectId: project.id, task: handover.whatToTry, startDate: start!, days: days === "5" ? 5 : 1, line: textOf(trialLines(Number(days)), lineId!) })}
      >
        ตกลง ลองดู
      </Primary>
    </>
  );
}

const RESULTS = [
  { id: "used", text: "ใช้แล้ว ใช้ได้" },
  { id: "stuck", text: "ใช้แล้ว แต่ติดอยู่จุดหนึ่ง" },
  { id: "notUsed", text: "วันนี้ไม่ได้ใช้" },
];

export function TryTurn({ turn, problem }: { turn: Of<"tryToday">; problem: Problem }) {
  const { world } = useWorld();
  const { run, trouble } = useAct();
  const { project, handover, day } = turn;
  const today = dayOf(world.now);
  const [result, setResult] = useState<string | null>(null);
  const [times, setTimes] = useState<number | null>(markOn(problem, today));
  const [note, setNote] = useState("");
  function send() {
    const logged = run("logTryDay", { projectId: project.id, date: today, result: result as "used", note });
    if (logged.ok && times !== null) run("markDay", { problemId: problem.id, date: today, times });
  }
  return (
    <>
      <Title>{`ลองใช้วันที่ ${day} |จาก ${project.trial?.days} วัน`}</Title>
      <Link href={thingHref(project)} className={PRIMARY}>{openWords(handover.tool)}</Link>
      <Choices legend="วันนี้เป็นยังไง" value={result} options={RESULTS} onChange={setResult} />
      {result === "stuck" && <WordsField label="ติดตรงไหน" value={note} onChange={setNote} hint="ทีมงานอ่านก่อนส่งต่อ" />}
      {result && (
        <div className={styles.reveal}>
          <CountDay legend="แล้ววันนี้ยังเจอเรื่องเดิมกี่ครั้ง" value={times} onCount={setTimes} />
          <Trouble>{trouble}</Trouble>
          <Primary onClick={send}>บันทึกของวันนี้</Primary>
        </div>
      )}
    </>
  );
}

interface SideProps {
  title: string;
  perDay: number;
  note: string;
  /** In pencil: the owner's guess, not a count. */
  guess?: boolean;
}

function Side({ title, perDay, note, guess }: SideProps) {
  const loops = Math.round(perDay);
  return (
    <div className={cn(guess && styles.pencil)}>
      <h3>{title}</h3>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        {loops > 0 && <path pathLength={1} d={ringPath(title, loops)} />}
      </svg>
      <p><b>{perDay}</b> ครั้งต่อวัน</p>
      <small>{note}</small>
    </div>
  );
}

const CHANGE = { less: "เจอน้อยลงในวันที่นับไว้", same: "เจอเท่าเดิมในวันที่นับไว้", more: "เจอบ่อยขึ้นในวันที่นับไว้" };

/**
 * The same count, before and during. With too few counted days before, the owner's
 * guess stands in, drawn in pencil and said to be a guess. It never says "less" then.
 */
export function BeforeAfterView({ problem, project }: { problem: Problem; project: Project }) {
  const result = beforeAfter(problem, project);
  const { before, after } = result;
  const counted = before.days >= DAYS_NEEDED;
  const rough = counted ? "ตอนลองนับไว้น้อยวัน เทียบได้แค่คร่าวๆ" : "ก่อนลองเป็นตัวเลขที่คุณกะไว้ ไม่ได้นับ เทียบได้แค่คร่าวๆ";
  return (
    <div className={styles.beforeAfter}>
      <div>
        {counted
          ? <Side title="ก่อนลอง" perDay={before.perDay} note={`นับไว้ ${before.days} วัน`} />
          : <Side title="ก่อนลอง" perDay={problem.timesPerDay} note="กะไว้" guess />}
        {after.days > 0
          ? <Side title="ตอนลอง" perDay={after.perDay} note={`นับไว้ ${after.days} วัน`} />
          : <div><h3>ตอนลอง</h3><p><b>?</b> ยังไม่ได้นับ</p></div>}
      </div>
      <p>{result.ready ? CHANGE[result.change] : rough}</p>
    </div>
  );
}

const DECISIONS = [
  { id: "keep", text: "ใช้ต่อ" },
  { id: "fix", text: "ให้แก้ก่อน แล้วลองใหม่" },
  { id: "stop", text: "พอแค่นี้" },
];
const DECIDE_BUTTON = { keep: "ใช้ต่อ", fix: "ส่งกลับให้ทีมแก้", stop: "จบเรื่องนี้" };

export function DecideTurn({ turn, problem }: { turn: Of<"decide">; problem: Problem }) {
  const { run, trouble } = useAct();
  const { project } = turn;
  const [choice, setChoice] = useState<"keep" | "fix" | "stop" | null>(null);
  const [whyId, setWhy] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const reasons = choice ? decideWhy(choice, project.handovers.at(-1)?.tool) : [];
  return (
    <>
      <Title>ลองครบแล้ว |จะใช้ต่อไหม</Title>
      <BeforeAfterView problem={problem} project={project} />
      {project.trial?.line && <Lead>ก่อนเริ่ม คุณบอกไว้ว่า {project.trial.line}</Lead>}
      <Choices legend="ตอบตรงๆ ได้เลย" value={choice} options={DECISIONS}
        onChange={(id) => { setChoice(id as "keep"); setWhy(null); }} />
      {choice && (
        <div className={styles.reveal} key={choice}>
          <Choices legend={choice === "fix" ? "แก้ตรงไหนก่อน" : "เพราะอะไร"} value={whyId} options={reasons} onChange={setWhy} />
          <WordsField label="เล่าเพิ่มได้ (ไม่ใส่ก็ได้)" value={note} onChange={setNote} hint="ทีมงานอ่านก่อนส่งต่อ" />
          <Trouble>{trouble}</Trouble>
          <Missing>{!whyId && "เลือกเหตุผลสักข้อก่อน"}</Missing>
          <Primary disabled={!whyId}
            onClick={() => run("decide", { projectId: project.id, choice, whyId: whyId!, why: textOf(reasons, whyId!), note })}>
            {DECIDE_BUTTON[choice]}
          </Primary>
        </div>
      )}
    </>
  );
}

/** The owner may stop at any time, not only after the trial. */
export function StopHere({ project }: { project: Project }) {
  const { run, trouble } = useAct();
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.stop}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>ไม่ไปต่อเรื่องนี้แล้ว</button>
      {open && (
        <div className={styles.reveal}>
          <Answers legend="เพราะอะไร" options={decideWhy("stop")}
            onAnswer={(id) => run("decide", { projectId: project.id, choice: "stop", whyId: id, why: textOf(decideWhy("stop"), id) })} />
          <Trouble>{trouble}</Trouble>
        </div>
      )}
    </div>
  );
}

/**
 * What brings a busy owner back: one message, when it's their turn. Nothing is sent from
 * the sample town, and the page says so.
 */
function NextMessage({ turn, problem, team }: { turn: Turn; problem: Problem; team: string }) {
  const messages: Partial<Record<Turn["kind"], string>> = {
    open: `มีทีมอยากมาช่วยเรื่อง “${problem.title}” เลือกวันที่สะดวกได้เลย`,
    interest: `มีทีมอยากมาช่วยเรื่อง “${problem.title}” เลือกวันที่สะดวกได้เลย`,
    meet: `${team}วาดมาให้เลือกสองแบบ แตะแบบที่อยากใช้ได้เลย`,
    drawing: `${team}วาดมาให้เลือกสองแบบ แตะแบบที่อยากใช้ได้เลย`,
    making: `ของที่คุณเลือกไว้เสร็จแล้ว ลองวันไหนดี`,
    fixing: `แก้ตามที่คุณบอกแล้ว ลองอีกทีวันไหนดี`,
  };
  const message = messages[turn.kind];
  if (!message) return null;
  const working = ["drawing", "making", "fixing"].includes(turn.kind);
  return (
    <figure className={styles.message}>
      <figcaption>ไม่ต้องคอยเปิดดู {working ? "พอทำเสร็จแล้ว" : "พอถึงตาคุณ"} ทีมงานจะส่งไลน์ไปบอกแบบนี้ (ในโลกตัวอย่างยังไม่ส่งจริง)</figcaption>
      <p>{message}</p>
    </figure>
  );
}

/** Something to use now: nobody should wait two weeks with empty hands. */
function Meanwhile({ kindId }: { kindId: string }) {
  const [open, setOpen] = useState(false);
  const item = annoyance(kindId);
  return (
    <>
      <Quiet aria-expanded={open} onClick={() => setOpen(!open)}>ระหว่างรอ ใช้{item.tool.name}ไปก่อน</Quiet>
      {open && <div className={styles.reveal}><UseToday annoyance={item} /></div>}
    </>
  );
}

/** Nothing for the owner to do: what happens next, and who has it. */
export function WaitTurn({ turn, problem }: { turn: Turn; problem: Problem }) {
  const { world } = useWorld();
  const project = "project" in turn ? turn.project : undefined;
  const team = teamOf(world, project?.teamId)?.name ?? "ทีม";
  const words: Partial<Record<Turn["kind"], [string, string]>> = {
    open: ["ป้ายขึ้นแล้ว |รอทีมมาเห็น", "ระหว่างนี้ ลองนับดูว่าเจอจริงวันละกี่ครั้ง ทีมที่มาจะได้เริ่มจากของจริง"],
    interest: ["มีทีมนักเรียนสนใจ|เรื่องนี้แล้ว", "ทีมงานกำลังดูให้ก่อน เรียบร้อยแล้วจะมาถามคุณ"],
    meet: [`${team}จะมา|${project?.meet ? meetWords(project.meet) : "ตามนัด"}`, "เขาอยากฟังครั้งล่าสุดที่เจอเรื่องนี้ แล้วขอดูตอนทำงานจริง ไม่ต้องเตรียมอะไร"],
    drawing: [`${team}|กำลังวาดแบบให้เลือก`, "จะมีสองแบบ คุณแค่บอกว่าแบบไหนใช้ที่นี่ไม่ได้"],
    making: [`${team}|กำลังทำของชิ้นแรก`, "ชิ้นแรกจะเล็กมาก ทำได้อย่างเดียว แต่ใช้กับงานจริงได้"],
    fixing: [`${team}|กำลังแก้ตามที่คุณบอก`, "แก้เสร็จจะเอามาให้ลองอีกรอบ"],
    reading: ["ทีมงานกำลังอ่าน|ให้ก่อน", "คุณเขียนเองบางคำ อ่านเสร็จแล้วป้ายจะขึ้นที่หน้าร้าน"],
    down: ["เอาป้ายเรื่องนี้ลงแล้ว", "ที่นับไว้ยังอยู่ จะบอกเรื่องใหม่เมื่อไหร่ก็ได้"],
  };
  const [title, lead] = words[turn.kind] ?? ["", ""];
  return (
    <>
      <Title>{title}</Title>
      <Lead>{lead}</Lead>
      {["open", "interest", "meet"].includes(turn.kind) && <Meanwhile kindId={problem.kindId} />}
      <NextMessage turn={turn} problem={problem} team={team} />
      {turn.kind === "open" && problem.marks.length > 0 && <p className={styles.small}>นับไปแล้ว {problem.marks.length} วัน</p>}
    </>
  );
}

/** Our team sent the typed words back. Nobody outside our team saw them. */
export function RewriteTurn({ problem }: { problem: Problem }) {
  const { me } = useWorld();
  const { run, trouble } = useAct();
  const router = useRouter();
  function again() {
    if (!run("takeDown", { problemId: problem.id }).ok) return;
    const { days, timesPerDay, freeTimes } = problem;
    saveDraft(me?.id ?? "", { ...EMPTY_DRAFT, kindId: "other", ownTitle: problem.title, days, timesPerDay, freeTimes, ownWords: problem.ownWords?.text ?? "" });
    router.push("/next/partner/new");
  }
  return (
    <>
      <Title>ทีมงานขอให้|เขียนเรื่องนี้ใหม่</Title>
      <Lead>อาจมีชื่อ เบอร์ หรือข้อมูลของใครอยู่ในนั้น นอกจากทีมงานยังไม่มีใครเห็น</Lead>
      <Trouble>{trouble}</Trouble>
      <Primary onClick={again}>เขียนใหม่</Primary>
    </>
  );
}

export function LaterTurn({ turn }: { turn: Of<"tryLater"> }) {
  const { world } = useWorld();
  const { project, handover, day } = turn;
  const trial = project.trial!;
  return (
    <>
      <Title>{day < 1 ? `เริ่มลอง${thaiAgo(trial.startDate, world.now)}` : "บันทึกของวันนี้แล้ว"}</Title>
      <Lead>{day < 1 ? `ลอง ${trial.days} วัน เปิดดูก่อนได้` : `เหลืออีก ${trial.days - day} วัน พรุ่งนี้มาบอกอีกทีว่าเป็นยังไง`}</Lead>
      <Link href={thingHref(project)} className={QUIET}>{openWords(handover.tool)}</Link>
    </>
  );
}

export function DoneTurn({ turn }: { turn: Of<"kept"> | Of<"stopped"> }) {
  const { world } = useWorld();
  const { project } = turn;
  const decision = project.decisions.at(-1);
  const line = world.evidence.find((item) => item.artifact?.type === "decision" && item.artifact.decisionId === decision?.id);
  const kept = turn.kind === "kept";
  const thing = project.handovers.at(-1)?.tool;
  return (
    <>
      <Title>{kept ? "ตกลงใช้ต่อแล้ว" : "หยุดเรื่องนี้แล้ว"}</Title>
      {line && <NewLine evidenceId={line.id} />}
      {!kept && <Lead>ขอบคุณที่บอกตรงๆ ทีมจะได้เก็บไว้ดูว่าลองแล้วติดอะไร</Lead>}
      {kept && thing && <Link href={thingHref(project)} className={QUIET}>{openWords(thing)}</Link>}
      {kept && <TellOwner project={project} />}
      <ConfirmLines projectId={project.id} />
    </>
  );
}
