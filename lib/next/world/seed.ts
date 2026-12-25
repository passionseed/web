import type { Meet, Moment, Person, Place, Tool, World } from "../types";
import { play, type ActionName, type Actions } from "./reduce";
import { box, circle, line, scribble } from "./sketch-shapes";

/**
 * The made-up town. Nobody here is real, and the page says so.
 *
 * What already happened is played through the same actions the screens use, so the seed
 * can never hold something the app itself would refuse.
 */
export const WORLD_VERSION = 9;
export const START: Moment = "2027-01-18T16:40"; // a Monday

// บูม and แก๊ป asked, and their parents said yes, before the preview opens: the visitor has someone to read on day one.
const PEOPLE: Person[] = [
  { id: "mind", nick: "มายด์", role: "maker", teamId: "t-orange", placeId: "workshop", parentId: "mae", look: { hair: "bob", hairColor: "#2b1d1a", skin: "#e2b08a", top: "#e8702a" } },
  { id: "te", nick: "เต้", role: "maker", teamId: "t-orange", placeId: "workshop", look: { hair: "short", hairColor: "#1d1716", skin: "#c98f68", top: "#f0c14b" } },
  { id: "ploy", nick: "พลอย", role: "maker", teamId: "t-orange", placeId: "workshop", look: { hair: "long", hairColor: "#3a2420", skin: "#efc6a2", top: "#d9554a" } },
  { id: "boom", nick: "บูม", role: "maker", sharing: "shared", teamId: "t-blue", placeId: "workshop", look: { hair: "cap", hairColor: "#2f6f8f", skin: "#c98f68", top: "#3f86a8" } },
  { id: "nam", nick: "น้ำ", role: "maker", teamId: "t-blue", placeId: "workshop", look: { hair: "long", hairColor: "#201817", skin: "#e2b08a", top: "#7fb4c4" } },
  { id: "gap", nick: "แก๊ป", role: "maker", sharing: "shared", teamId: "t-green", placeId: "workshop", look: { hair: "curly", hairColor: "#2b1d1a", skin: "#b57a54", top: "#5d8f55" } },
  { id: "jane", nick: "เจน", role: "maker", teamId: "t-green", placeId: "workshop", look: { hair: "bob", hairColor: "#4a2e22", skin: "#efc6a2", top: "#9bb36a" } },
  { id: "nuan", nick: "ป้านวล", role: "partner", placeId: "noodles", look: { hair: "bun", hairColor: "#3b3230", skin: "#d9a47c", top: "#a63d4a" } },
  { id: "jiw", nick: "ครูจิ๋ว", role: "partner", placeId: "school", look: { hair: "bob", hairColor: "#2b2321", skin: "#e2b08a", top: "#6b5a8c" } },
  { id: "chai", nick: "ลุงชัย", role: "partner", placeId: "farm", look: { hair: "cap", hairColor: "#8a7a4a", skin: "#b57a54", top: "#4f7a4a" } },
  { id: "oy", nick: "เจ๊อ้อย", role: "partner", placeId: "laundry", look: { hair: "curly", hairColor: "#5a2f28", skin: "#efc6a2", top: "#c05a7a" } },
  { id: "fon", nick: "หมอฝน", role: "partner", placeId: "clinic", look: { hair: "long", hairColor: "#231a19", skin: "#e2b08a", top: "#e9e4da" } },
  { id: "roeng", nick: "น้าเริง", role: "partner", placeId: "pier", look: { hair: "short", hairColor: "#6a6460", skin: "#b57a54", top: "#35566b" } },
  { id: "pen", nick: "น้าเพ็ญ", role: "partner", placeId: "curry", look: { hair: "bob", hairColor: "#4a3a34", skin: "#c98f68", top: "#3f7a6a" } },
  { id: "jaew", nick: "ป้าแจ๋ว", role: "partner", placeId: "market", look: { hair: "bun", hairColor: "#6a6460", skin: "#d9a47c", top: "#c98a2e" } },
  { id: "nan", nick: "พี่แนน", role: "mentor", placeId: "sala", canCheck: true, look: { hair: "long", hairColor: "#33211c", skin: "#d9a47c", top: "#8a3350" } },
  { id: "mae", nick: "แม่ของมายด์", role: "parent", placeId: "home", look: { hair: "bun", hairColor: "#2b1d1a", skin: "#e2b08a", top: "#7a6a9a" } },
  { id: "prang", nick: "อาจารย์ปราง", role: "visitor", look: { hair: "short", hairColor: "#4a4340", skin: "#efc6a2", top: "#394a5c" } },
];

const PLACES: Place[] = [
  { id: "workshop", name: "โรงเรือ", kind: "workshop", side: "left", row: 0 },
  { id: "home", name: "บ้านมายด์", kind: "home", side: "right", row: 0 },
  { id: "noodles", name: "ร้านก๋วยเตี๋ยวป้านวล", kind: "noodles", side: "right", row: 1 },
  { id: "sala", name: "ศาลาพี่เลี้ยง", kind: "sala", side: "left", row: 1 },
  { id: "laundry", name: "ร้านซักรีดเจ๊อ้อย", kind: "laundry", side: "left", row: 2 },
  { id: "school", name: "ห้องธุรการโรงเรียนริมคลอง", kind: "school", side: "right", row: 2 },
  { id: "clinic", name: "คลินิกสัตว์หมอฝน", kind: "clinic", side: "right", row: 3 },
  { id: "farm", name: "สวนผักลุงชัย", kind: "farm", side: "left", row: 3 },
  // The second food shop: who ป้านวล can tell.
  { id: "curry", name: "เรือข้าวแกงน้าเพ็ญ", kind: "foodboat", side: "right", row: -1 },
  { id: "pier", name: "ท่าเรือน้าเริง", kind: "pier", side: "left", row: 4, behindGate: true },
  { id: "market", name: "ตลาดน้ำป้าแจ๋ว", kind: "market", side: "right", row: 4, behindGate: true },
];

const ANSWERS: Extract<Tool, { kind: "answers" }> = {
  kind: "answers", title: "เอกสารที่ต้องเตรียม", big: false,
  pairs: [
    { q: "ย้ายเข้าใช้อะไรบ้าง", a: "สำเนาทะเบียนบ้าน 1 ใบ รูปถ่าย 2 ใบ และใบแสดงผลการเรียนตัวจริง" },
    { q: "ขอใบรับรองกี่วันได้", a: "ยื่นก่อนเที่ยง ได้พรุ่งนี้บ่าย" },
    { q: "ลืมสำเนาทะเบียนบ้านทำไง", a: "ถ่ายรูปตัวจริงมาก่อนได้ แล้วเอาสำเนามาส่งภายในอาทิตย์นั้น" },
  ],
};

/** Everything up to the moment the visitor arrives. */
export function createWorld(): World {
  const world: World = {
    version: WORLD_VERSION, now: "2027-01-04T09:00", seq: 0, people: structuredCopy(PEOPLE), places: structuredCopy(PLACES),
    problems: [], requests: [], teams: [
      { id: "t-orange", name: "ทีมเรือส้ม", boat: "orange", memberIds: ["mind", "te", "ploy"], mentorId: "nan", notes: [] },
      { id: "t-blue", name: "ทีมเรือฟ้า", boat: "blue", memberIds: ["boom", "nam"], mentorId: "nan", notes: [] },
      { id: "t-green", name: "ทีมเรือเขียว", boat: "green", memberIds: ["gap", "jane"], mentorId: "nan", notes: [] },
    ],
    projects: [], evidence: [], questions: [], inquiries: [], tips: [], events: [],
  };

  const at = (moment: Moment) => { world.now = moment; };
  const act = <Name extends ActionName>(by: string, name: Name, input: Actions[Name]) => {
    const id = play(world, by, name, input) ?? "";
    // These teams typed their own words, so พี่แนน read them before the owner did.
    if (name === "shareSketches" || name === "handOver") {
      const projectId = (input as { projectId: string }).projectId;
      play(world, "nan", "checkWords", { ref: { in: name === "handOver" ? "handover" : "sketches", projectId }, answer: "pass" });
    }
    return id;
  };
  const confirm = (by: string, projectId: string, kinds: string[]) => {
    for (const evidence of world.evidence) {
      if (evidence.projectId === projectId && kinds.includes(evidence.kind) && !evidence.confirmations.some((item) => item.byId === by)) {
        act(by, "confirmEvidence", { evidenceId: evidence.id, agrees: true });
      }
    }
  };
  /** Days the owner really counted. The rest of the calendar stays the owner's guess. */
  const count = (owner: string, problemId: string, marks: Record<string, number>) => {
    for (const [day, times] of Object.entries(marks)) act(owner, "markDay", { problemId, date: `2027-01-${day}`, times });
  };
  /** Ask, check and accept: how every project in the town began. */
  const begin = (maker: string, owner: string, problemId: string, guess: string, meet: Meet, ask: "talk10" | "watch20" = "watch20") => {
    const requestId = act(maker, "askForProblem", {
      problemId, guess, whyId: "seen-it", whyLine: "เคยเจอเรื่องแบบนี้กับตัว", ask, meet,
    });
    act("nan", "checkRequest", { requestId, answer: "pass", items: { place: true, together: true, parents: true, contact: true, words: true } });
    return act(owner, "answerRequest", { requestId, answer: "yes" });
  };
  const post = (owner: string, problem: Omit<Actions["postProblem"], "freeTimes" | "bahtEach"> & Partial<Actions["postProblem"]>) => {
    const id = act(owner, "postProblem", { freeTimes: ["afternoon"], bahtEach: 0, ...problem });
    // Their own words, so พี่แนน read them before the sign went up.
    if (world.problems.at(-1)?.hold) act("nan", "checkWords", { ref: { in: "title", id }, answer: "pass" });
    return id;
  };

  // The farm: ทีมเรือส้ม's first try, stopped honestly on day 3.
  at("2027-01-04T09:00");
  const water = post("chai", { kindId: "other", title: "จำไม่ได้ว่ารดน้ำแปลงไหนไปแล้ว", days: [1, 2, 3, 4, 5, 6, 0], timesPerDay: 2, minutesEach: 15, today: "ถามกันเองแล้วรดซ้ำ", freeTimes: ["morning"] });
  const farm = begin("mind", "chai", water, "น่าจะเพราะรดกันหลายคนแล้วไม่ได้จด", { date: "2027-01-05", time: "09:30" });
  at("2027-01-05T09:30");
  act("mind", "logTalk", { projectId: farm, who: ["mind", "ploy"], asked: ["last-time"], heard: ["คนงานสามคนรดไม่พร้อมกัน", "แปลงพริกโดนรดซ้ำบ่อยสุด"] });
  act("mind", "logVisit", { projectId: farm, who: ["mind", "te", "ploy"], label: "เดินกลับมาถามว่ารดหรือยัง", count: 6, minutes: 40 });
  at("2027-01-06T16:00");
  act("ploy", "shareSketches", { projectId: farm, two: [
    { label: "ติ๊กในมือถือ", strokes: [box(90, 20, 120, 180), box(108, 50, 20, 20), scribble(138, 62, 56), box(108, 90, 20, 20), scribble(138, 102, 56), box(108, 130, 20, 20), scribble(138, 142, 50)] },
    { label: "ป้ายไม้ปักแปลง", strokes: [line(150, 200, 150, 120), box(100, 60, 100, 60), scribble(114, 92, 70), line(30, 204, 110, 200, 200, 206, 280, 200)] },
  ] });
  act("chai", "answerSketch", { projectId: farm, cannotUseId: world.projects[0].sketches[1].id, whyId: "breaks", why: "โดนฝนแล้วพังแน่" });
  act("te", "saveDraft", { projectId: farm, tool: { kind: "rounds", title: "แปลงไหนรดแล้ว", big: true, items: ["แปลงผักบุ้ง", "แปลงคะน้า", "แปลงพริก"] } });
  at("2027-01-08T10:00");
  act("te", "handOver", { projectId: farm, who: ["te"], whatToTry: "รดเสร็จแล้วกดแปลงนั้น" });
  act("chai", "agreeTrial", { projectId: farm, task: "กดทุกครั้งที่รดเสร็จ", startDate: "2027-01-09", days: 5, line: "ถ้าสามวันยังไม่ได้กด ให้หยุด" });
  at("2027-01-09T18:00");
  act("chai", "logTryDay", { projectId: farm, date: "2027-01-09", result: "stuck" });
  at("2027-01-11T18:00");
  act("chai", "logTryDay", { projectId: farm, date: "2027-01-11", result: "notUsed" });
  confirm("chai", farm, ["talk", "visit", "build"]);
  // ลุงชัย can say it happened. Only the people beside them can say who did it.
  confirm("te", farm, ["talk"]);
  confirm("nan", farm, ["visit"]);
  act("chai", "decide", { projectId: farm, choice: "stop", whyId: "no-signal", why: "ในแปลงไม่มีสัญญาณ เปิดไม่ขึ้น" });

  // The school office: ทีมเรือฟ้า, stuck, fixed, then kept. บูม did most of it.
  at("2027-01-05T10:00");
  const papers = post("jiw", { kindId: "missing-papers", title: "เอกสารส่งไม่ครบ ต้องโทรตามทีละบ้าน", days: [1, 2, 3, 4, 5], timesPerDay: 9, minutesEach: 6, today: "จดใส่สมุดแล้วโทรตามตอนเย็น" });
  const office = begin("boom", "jiw", papers, "น่าจะเพราะไม่มีที่ให้ดูว่าต้องใช้อะไรบ้าง", { date: "2027-01-06", time: "10:30" }, "talk10");
  at("2027-01-06T10:30");
  act("boom", "logTalk", { projectId: office, who: ["boom", "nam"], asked: ["last-time"], heard: ["คนถามซ้ำสามเรื่องเดิม", "ช่วงเช้าโทรศัพท์ไม่หยุด"] });
  act("boom", "logVisit", { projectId: office, who: ["boom", "nam"], label: "มีคนเดินมาถามที่โต๊ะ", count: 11, minutes: 30 });
  act("boom", "shareSketches", { projectId: office, two: [
    { label: "กดคำถามแล้วเห็นคำตอบ", strokes: [box(70, 24, 160, 40), scribble(88, 46, 116), box(70, 78, 160, 40), scribble(88, 100, 96), box(70, 132, 160, 60), scribble(88, 154, 120), scribble(88, 174, 90)] },
    { label: "แผ่นพับวางหน้าห้อง", strokes: [line(60, 40, 150, 60, 240, 40), line(60, 40, 60, 180, 150, 200, 240, 180, 240, 40), line(150, 60, 150, 200), scribble(76, 90, 56), scribble(168, 90, 56)] },
  ] });
  act("jiw", "answerSketch", { projectId: office, cannotUseId: world.projects[1].sketches[1].id, whyId: "extra-work", why: "ต้องพิมพ์ใหม่ทุกครั้งที่เปลี่ยน" });
  act("boom", "saveDraft", { projectId: office, tool: { ...ANSWERS, pairs: ANSWERS.pairs.slice(0, 2) } });
  at("2027-01-07T15:00");
  count("jiw", papers, { "05": 9, "06": 11, "07": 7 });
  act("boom", "handOver", { projectId: office, who: ["boom"], whatToTry: "มีคนถาม ให้เปิดหน้านี้ให้ดูก่อนตอบ" });
  act("jiw", "agreeTrial", { projectId: office, task: "เปิดให้ผู้ปกครองดูก่อนตอบเอง", startDate: "2027-01-08", days: 1, line: "ถ้ายังต้องตอบเองเกินครึ่ง ให้แก้" });
  at("2027-01-08T11:20");
  for (let tap = 0; tap < 4; tap += 1) act("jiw", "toolTap", { projectId: office, tap: { do: "open", q: ANSWERS.pairs[tap % 2].q } });
  act("jiw", "logTryDay", { projectId: office, date: "2027-01-08", result: "stuck" });
  at("2027-01-09T09:00");
  act("jiw", "decide", { projectId: office, choice: "fix", whyId: "missing", why: "ขาดเรื่องที่คนถามบ่อยสุด" });
  at("2027-01-10T17:00");
  act("boom", "saveDraft", { projectId: office, tool: { ...ANSWERS, big: true } });
  act("boom", "handOver", { projectId: office, who: ["boom", "nam"], whatToTry: "ลองดูว่าข้อใหม่ตอบแทนได้ไหม", changed: "เพิ่มเรื่องลืมสำเนา และทำตัวหนังสือใหญ่ขึ้น" });
  act("jiw", "agreeTrial", { projectId: office, task: "เปิดให้ผู้ปกครองดูก่อนตอบเอง", startDate: "2027-01-11", days: 5, line: "ถ้าใช้ได้สามวันขึ้นไป จะใช้ต่อ" });
  for (const [day, uses] of [["2027-01-11", 7], ["2027-01-12", 9], ["2027-01-13", 6], ["2027-01-14", 8]] as const) {
    at(`${day}T15:30`);
    for (let tap = 0; tap < uses; tap += 1) act("jiw", "toolTap", { projectId: office, tap: { do: "open", q: ANSWERS.pairs[tap % 3].q } });
    act("jiw", "logTryDay", { projectId: office, date: day, result: "used" });
  }
  at("2027-01-15T15:30");
  act("jiw", "logTryDay", { projectId: office, date: "2027-01-15", result: "notUsed" });
  at("2027-01-16T10:00");
  count("jiw", papers, { "08": 8, "11": 4, "12": 3, "13": 3, "14": 2 });
  confirm("jiw", office, ["talk", "visit", "build", "fix"]);
  confirm("nam", office, ["build", "sketch"]);
  confirm("nan", office, ["visit"]);
  act("jiw", "decide", { projectId: office, choice: "keep", whyId: "less-work", why: "โทรศัพท์เงียบลงจริง" });

  // The laundry: ทีมเรือเขียว is in the middle of a five-day trial.
  at("2027-01-11T09:20");
  const calls = post("oy", { kindId: "is-it-ready", title: "ลูกค้าโทรถามว่าผ้าเสร็จยัง ทั้งวัน", days: [1, 2, 3, 4, 5, 6], timesPerDay: 12, minutesEach: 3, today: "วางมือจากเตารีดไปรับสาย", freeTimes: ["morning"] });
  const laundry = begin("gap", "oy", calls, "ลูกค้าน่าจะแค่อยากรู้ว่ามาเอาได้หรือยัง", { date: "2027-01-12", time: "10:00" });
  at("2027-01-12T10:00");
  act("jane", "logTalk", { projectId: laundry, who: ["gap", "jane"], asked: ["last-time"], heard: ["สายเข้าตอนรีดผ้าอยู่ทุกที", "ลูกค้าประจำถามบ่อยสุด"] });
  act("gap", "logVisit", { projectId: laundry, who: ["gap", "jane"], label: "โทรศัพท์ดัง", count: 5, minutes: 30 });
  act("jane", "shareSketches", { projectId: laundry, two: [
    { label: "กระดานคิวผ้า", strokes: [box(50, 30, 200, 150), line(150, 30, 150, 180), scribble(66, 60, 60), scribble(66, 90, 60), scribble(168, 60, 60)] },
    { label: "ผูกป้ายสีที่ตะกร้า", strokes: [circle(150, 90, 40), line(150, 50, 150, 20), box(110, 130, 80, 50), scribble(122, 156, 56)] },
  ] });
  act("oy", "answerSketch", { projectId: laundry, cannotUseId: world.projects[2].sketches[1].id, whyId: "customers-wont", why: "ลูกค้าไม่ได้มาดูที่ร้าน" });
  act("gap", "saveDraft", { projectId: laundry, tool: { kind: "board", title: "ผ้าใครเสร็จแล้ว", big: true, who: ["ตะกร้า 1", "ตะกร้า 2", "ตะกร้า 3", "ตะกร้า 4"], what: ["ซัก", "รีด", "ผ้านวม"] } });
  at("2027-01-15T16:00");
  act("gap", "handOver", { projectId: laundry, who: ["gap", "jane"], whatToTry: "รับผ้ามาใส่ตะกร้า แล้วกดว่าต้องทำอะไร" });
  act("oy", "agreeTrial", { projectId: laundry, task: "ลงทุกตะกร้าที่รับมา", startDate: "2027-01-16", days: 5, line: "ถ้าสายเข้าน้อยลงจะใช้ต่อ" });
  at("2027-01-16T17:30");
  act("oy", "toolTap", { projectId: laundry, tap: { do: "add", who: "ตะกร้า 1", what: ["ซัก", "รีด"] } });
  act("oy", "toolTap", { projectId: laundry, tap: { do: "add", who: "ตะกร้า 3", what: ["ผ้านวม"] } });
  act("oy", "logTryDay", { projectId: laundry, date: "2027-01-16", result: "used" });
  at("2027-01-17T10:10");
  act("nan", "askTeam", { projectId: laundry, text: "ถ้าวันไหนเจ๊อ้อยไม่อยู่ร้าน ใครเป็นคนกด" });
  act("jane", "answerMentor", { questionId: world.questions[0].id, text: "ลืมคิดเลย จะไปถามลูกจ้างที่ร้านพรุ่งนี้", changedPlan: true });

  // The vet: ทีมเรือฟ้า has drawn two ideas and is waiting for an answer.
  at("2027-01-16T11:00");
  const visits = post("fon", { kindId: "missed-appointment", title: "เจ้าของลืมวันนัดฉีดยาของหมา", days: [1, 3, 5], timesPerDay: 3, minutesEach: 8, today: "โทรเตือนเองตอนว่าง" });
  const clinic = begin("nam", "fon", visits, "น่าจะจดวันนัดไว้ในกระดาษแล้วทำหาย", { date: "2027-01-17", time: "14:30" }, "talk10");
  at("2027-01-17T14:30");
  act("nam", "logTalk", { projectId: clinic, who: ["nam", "boom"], asked: ["last-time"], heard: ["นัดล่วงหน้าเป็นเดือน", "บัตรนัดหายบ่อย"] });
  act("nam", "logVisit", { projectId: clinic, who: ["nam", "boom"], label: "คนไม่มาตามนัด", count: 2, minutes: 60 });
  at("2027-01-18T13:00");
  act("nam", "shareSketches", { projectId: clinic, two: [
    { label: "ปฏิทินที่ประตูตู้เย็น", strokes: [box(80, 20, 140, 180), line(80, 60, 220, 60), scribble(100, 42, 90), box(94, 76, 28, 28), box(134, 76, 28, 28), circle(188, 90, 16), box(94, 118, 28, 28), box(134, 118, 28, 28)] },
    { label: "ติ๊กชื่อหมารายวัน", strokes: [box(70, 30, 160, 160), box(88, 52, 18, 18), scribble(118, 64, 90), box(88, 92, 18, 18), scribble(118, 104, 76), box(88, 132, 18, 18), scribble(118, 144, 84)] },
  ] });

  // Open now, and two harder ones behind the water gate.
  at("2027-01-17T08:30");
  const leftover = post("chai", { kindId: "leftover-veg", title: "ผักเหลือทุกวันศุกร์ ไม่รู้ต้องตัดเท่าไหร่", days: [5], timesPerDay: 1, minutesEach: 60, today: "ตัดเผื่อไว้ก่อน ที่เหลือทิ้ง", freeTimes: ["morning", "evening"] });
  at("2027-01-17T09:00");
  post("roeng", { kindId: "other", title: "คนรอเรือไม่รู้ว่าลำต่อไปมากี่โมง", days: [0, 1, 2, 3, 4, 5, 6], timesPerDay: 20, minutesEach: 4, today: "ตะโกนบอกเอา", needs: [{ kind: "partner-decided", count: 2 }] });
  post("jaew", { kindId: "other", title: "แผงว่างกับแผงเต็มไม่มีใครรู้ก่อน เถียงกันทุกเสาร์", days: [6], timesPerDay: 6, minutesEach: 15, today: "ใครมาก่อนได้ก่อน", needs: [{ kind: "kept", count: 1 }, { kind: "fixed-after-feedback", count: 1 }] });

  const watched = world.evidence.find((line) => line.projectId === farm && line.kind === "visit")!;
  at("2027-01-12T18:40");
  act("mind", "addReflection", { evidenceId: watched.id, text: "จะเปิดมือถือในแปลงให้ดูก่อน จะได้รู้ตั้งแต่วันแรกว่าไม่มีสัญญาณ" });
  act("nan", "checkWords", { ref: { in: "reflection", evidenceId: watched.id, index: 0 }, answer: "pass" });

  world.teams[0].notes.push(
    { id: "n-a", byId: "te", at: "2027-01-12T18:20", text: "เรื่องสวนพังเพราะเราไม่ได้ลองเปิดในแปลงจริงก่อนส่ง" },
    { id: "n-b", byId: "mind", at: "2027-01-12T18:32", text: "รอบหน้าไปยืนตรงที่เขาใช้ก่อนเลย" }
  );
  at(START);
  // What already happened isn't news to anyone when the preview opens.
  for (const maker of world.people.filter((person) => person.role === "maker")) {
    const readers = [maker.id, maker.parentId, maker.sharing === "shared" ? "prang" : undefined];
    for (const reader of readers) if (reader) act(reader, "sawRecord", { makerId: maker.id });
  }
  count("chai", water, { "04": 2, "05": 3, "06": 2, "07": 2, "08": 3, "09": 2, "11": 2 });
  count("jiw", papers, { "05": 9, "06": 11, "07": 8, "08": 7, "11": 4, "12": 3, "13": 2, "14": 2, "15": 3 });
  count("oy", calls, { "11": 12, "12": 14, "13": 11, "14": 12, "15": 13, "16": 8, "18": 6 });
  count("fon", visits, { "13": 2, "15": 3, "18": 2 });
  count("chai", leftover, { "08": 1, "15": 1 });
  return world;
}

function structuredCopy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
