import { foundation } from "./foundation";
import { type BoardItem, type LoopTeam, type Note, plusMinutes, type Product, type Send } from "./loop";
import { LOOP_ROUTES } from "./loopRoutes";

/**
 * Made-up teams for the loop preview. Nothing here comes from a real team or a real student, and the
 * notes describe work rather than quote anyone. The clock is fixed so every visit looks the same.
 */
export const SAMPLE_NOW = "2027-01-21T16:00:00+07:00"; // a Thursday
/** The team with only an idea is seen in its first week, right after the class on Monday 4 January. */
const OWN_START: Record<string, string> = { h: "2027-01-04T21:00:00+07:00" };

/** What time it is for a team: a minute after the last thing that happened to it, so its story runs forward. */
export function clockOf(team: LoopTeam): string {
  const times = [OWN_START[team.id] ?? SAMPLE_NOW, ...team.sends.map((send) => send.at), ...team.notes.map((note) => note.at)];
  return plusMinutes(times.sort().at(-1)!, 1);
}

/** The teams the student side can look through: with only an idea, with a partner, without one, and waiting for its place to be checked. */
export const MY_TEAMS: readonly { id: string; label: string }[] = [
  { id: "h", label: "มีแค่ไอเดีย" },
  { id: "a", label: "มีพาร์ตเนอร์" },
  { id: "b", label: "ยังไม่มี" },
  { id: "g", label: "รอตรวจที่" },
];

/** Whose eyes the mentor side looks through: made up, unlike the booking list (MENTORS). */
export const SAMPLE_MENTOR = "พี่สมมติ 2";

const send = (part: Pick<Send, "stop" | "at" | "work" | "changed" | "forWho"> & Partial<Send>): Send => ({
  block: null,
  reaction: "none",
  happened: null,
  board: [],
  plan: null,
  help: null,
  answer: null,
  lastThing: null,
  status: "sent",
  ...part,
});
const note = (part: Pick<Note, "stop" | "at" | "saw" | "unseen" | "question" | "oneThing"> & Partial<Note>): Note => ({
  mentor: "พี่สมมติ 1",
  block: null,
  seen: null,
  when: "ก่อนคุยรอบหน้า",
  ...part,
});

/** Notes two to a row, each with its words, as a board the team sent. */
const notes = (texts: string[], height = 128): BoardItem[] =>
  texts.map((text, i) => ({ id: `n${i}`, x: 12 + (i % 2) * 172, y: 12 + Math.floor(i / 2) * (height + 12), width: 164, height, tone: "note" as const, text }));

const product = (id: string, name: string, screen: Product["screen"]): Product => ({ name, href: LOOP_ROUTES.product(id), screen });

export const SAMPLE_TEAMS: LoopTeam[] = [
  // Has a partner: a school library agreed to try it on a real day, and that day is today.
  {
    id: "a",
    name: "ทีมสมมติ ก",
    goal: "ช่วยครูห้องสมุดที่ต้องเขียนใบทวงหนังสือทุกวัน ให้เสร็จเร็วขึ้น",
    place: { name: "ห้องสมุดโรงเรียนสมมติ", checked: true },
    proofs: { 1: "วันศุกร์ 8 ม.ค.", 2: "วันพุธ 13 ม.ค.", 3: "ครูเลือกวันพฤหัสบดี 21 ม.ค.", 4: "วันอังคาร 19 ม.ค." },
    confirmed: [1, 2, 4],
    product: product("a", "ใบทวงวันนี้", { title: "ใบทวงของวันนี้", rows: ["ม.4/2 · 3 เล่ม", "ม.5/1 · 1 เล่ม", "ม.6/3 · 2 เล่ม"], button: "พิมพ์ใบทวง" }),
    people: ["เอ", "บี", "ซี"],
    mentors: ["พี่สมมติ 1"],
    stop: 5,
    finished: false,
    stuck: false,
    green: false,
    focus: { text: "เขียนไว้ก่อนลอง: เหลือกี่นาทีถึงจะไปต่อ", when: "วันพฤหัสบดี 21 ม.ค.", by: "note", block: null },
    foundation: foundation({
      who: { level: "seen", evidence: { text: "ครูห้องสมุดเจอทุกวัน อีก 2 คนที่คุยเจอเดือนละครั้ง", item: null }, verdict: { kind: "confirmed", why: null, mentor: "พี่สมมติ 1", at: "2027-01-09T20:20:00+07:00" } },
      problem: { level: "seen", evidence: { text: "เห็นครูเขียนใบทวงมือ 12 ใบหลังเลิกเรียน", item: null }, verdict: null },
      today: { level: "seen", evidence: { text: "จับเวลาแล้ว 25 นาที เริ่มนับตอนเปิดสมุดยืม", item: "time" }, verdict: { kind: "confirmed", why: null, mentor: "พี่สมมติ 1", at: "2027-01-16T15:20:00+07:00" } },
      promise: { level: "heard", evidence: { text: "ครูตัดช่องเบอร์โทรออก แล้วบอกว่าที่เหลือใช้ได้", item: null }, verdict: null },
      works: { level: "seen", evidence: { text: "ครูดูใบตัวอย่าง 3 ใบ บอกว่าเหมือนของจริง", item: "same" }, verdict: { kind: "confirmed", why: null, mentor: "พี่สมมติ 2", at: "2027-01-20T20:20:00+07:00" } },
    }),
    sends: [
      send({ stop: 1, at: "2027-01-08T19:10:00+07:00", forWho: "ครูห้องสมุดที่ต้องตามหนังสือค้างส่ง", work: ["โน้ตจาก 3 คน", "เลือกห้องสมุดโรงเรียน ส่งให้ทีมงานตรวจแล้ว"], changed: "เดาว่านักเรียนที่ยืมบ่อยเจอหนักสุด แต่คนที่เจอทุกวันคือครูห้องสมุด" }),
      send({ stop: 2, at: "2027-01-13T18:40:00+07:00", forWho: "ครูห้องสมุดที่เขียนใบทวงมือทุกวัน", work: ["25 นาที ต่อ 12 ใบ", "เลือกแล้ว: ไปต่อ แต่ทำแค่ใบทวง"], changed: "เดาว่าใช้ไม่ถึง 10 นาที แต่นับได้ 25 นาที เพราะครูเปิดสมุดยืม 2 เล่มสลับกัน" }),
      send({ stop: 3, at: "2027-01-17T20:00:00+07:00", forWho: "ครูห้องสมุดที่เขียนใบทวงมือทุกวัน", happened: "ครูขีดช่องเบอร์โทรออก แล้วเลือกแบบที่ 1", work: ["ภาพร่างที่มีรอยแก้ของครู", "ครูเลือกเอง: ลองกับใบทวงวันพฤหัสบดี 21 ม.ค."], changed: "เดาว่าครูอยากเห็นทุกคนที่ยืม แต่ครูขอแค่คนที่ค้างวันนี้", reaction: "good" }),
      send({
        stop: 4,
        at: "2027-01-19T20:40:00+07:00",
        forWho: "ครูห้องสมุดที่เขียนใบทวงมือทุกวัน",
        happened: "คนนอกทีมทำใบทวงได้จนจบ แต่ถามว่าเลือกห้องเรียนตรงไหน",
        work: ["ลิงก์ที่เปิดใช้ได้", "ใบตัวอย่าง 3 ใบที่ครูดูแล้ว"],
        board: notes(["ใบตัวอย่างที่ 1 ครูบอกว่าเหมือนของจริง", "ใบที่ 2 วันที่ผิดไป 1 วัน แก้แล้ว", "ใบตัวอย่างที่ 3 ครูบอกว่าเหมือนของจริง", "คนนอกทีมทำจบ แต่ถามว่าเลือกห้องเรียนตรงไหน"]),
        changed: "เดาว่าจะถูกทั้ง 3 ใบ แต่ใบที่ 2 วันที่ผิด",
        reaction: "good",
      }),
    ],
    notes: [
      note({ stop: 1, at: "2027-01-09T20:20:00+07:00", saw: "3 คนเล่าครั้งล่าสุดได้ และทีมงานตรวจห้องสมุดให้แล้ว", unseen: "ใบทวงใช้เวลาเท่าไหร่จริงๆ", question: "ถ้าใช้แค่ 5 นาที ทีมจะยังทำเรื่องนี้ไหม", oneThing: "เขียนให้จบก่อนวันอังคาร: ถ้าเห็นว่า… เราจะเปลี่ยนเรื่อง" }),
      note({ stop: 2, at: "2027-01-16T15:20:00+07:00", saw: "จับเวลาเองได้ 25 นาที และตัดสินใจตามประโยคที่เขียนไว้ก่อนไป", unseen: "ครูอยากให้ช่วยตรงไหนก่อน", question: "ใน 25 นาทีนั้น ตรงไหนที่ครูทำซ้ำ", oneThing: "วาด 2 แบบ แล้วให้ครูขีดแก้" }),
      note({ stop: 4, at: "2027-01-20T20:20:00+07:00", mentor: "พี่สมมติ 2", saw: "เปิดลิงก์จากมือถือพี่ได้ และครูบอกว่าใบตัวอย่าง 3 ใบเหมือนของจริง", unseen: "เห็นอะไรถึงจะไปต่อ แก้ก่อน หรือหยุด", question: "ถ้าครูไม่ได้ใช้เลยสักวัน จะรู้ได้ยังไง", oneThing: "เขียนไว้ก่อนลอง: เหลือกี่นาทีถึงจะไปต่อ", when: "วันพฤหัสบดี 21 ม.ค." }),
    ],
    talk: null,
  },
  // No partner yet, and doing fine: three people who have the problem use it while the team watches.
  {
    id: "b",
    name: "ทีมสมมติ ข",
    goal: "ช่วยนักเรียนที่สอบหลายวิชาติดกัน ให้รู้ว่าคืนนี้ควรอ่านอะไรก่อน",
    place: null,
    proofs: { 1: "วันอังคาร 12 ม.ค.", 2: "วันเสาร์ 16 ม.ค.", 3: "3 คนเลือกคืนวันจันทร์ 25 ม.ค." },
    confirmed: [1, 2, 3],
    product: product("b", "คืนนี้อ่านอะไร", { title: "คืนนี้อ่านอะไรก่อน", rows: ["1. เคมี บทที่ 3", "2. สังคม บทที่ 1", "3. อังกฤษ คำศัพท์"], button: "เริ่มอ่าน 25 นาที" }),
    people: ["ดี", "อี", "เอฟ", "จี"],
    mentors: ["พี่สมมติ 1", "พี่สมมติ 2"],
    stop: 4,
    finished: false,
    stuck: false,
    green: false,
    focus: { text: "ให้คนนอกทีม 1 คนลองจากมือถือเขา", when: "วันเสาร์ 23 ม.ค.", by: "note", block: null },
    foundation: foundation({
      who: { level: "heard", evidence: { text: "คุยกับ ม.6 3 คนที่สอบ 3 วิชาติดกัน", item: null }, verdict: { kind: "confirmed", why: null, mentor: "พี่สมมติ 2", at: "2027-01-13T20:30:00+07:00" } },
      problem: { level: "heard", evidence: { text: "ทั้ง 3 คนเล่าคืนก่อนสอบครั้งล่าสุดได้", item: null }, verdict: null },
      today: { level: "seen", evidence: { text: "ให้ 1 คนทำให้ดู ใช้ 18 นาทีกว่าจะเริ่มอ่าน", item: "plan" }, verdict: null },
      promise: { level: "heard", evidence: { text: "คนที่ดูภาพร่างตัดปฏิทินออก เหลือแค่คืนนี้", item: null }, verdict: null },
    }),
    sends: [
      send({ stop: 1, at: "2027-01-12T20:10:00+07:00", forWho: "ม.6 ที่สอบหลายวิชาติดกัน", work: ["โน้ตจาก 3 คน", "จะให้ 1 คนทำให้ดูในห้องเรียน"], changed: "เดาว่าเพื่อนขี้เกียจ แต่เขาอยากอ่าน แค่เลือกไม่ถูกว่าเริ่มตรงไหน" }),
      send({ stop: 2, at: "2027-01-16T18:30:00+07:00", forWho: "ม.6 ที่สอบหลายวิชาติดกัน", work: ["18 นาทีก่อนเริ่มอ่าน", "เลือกแล้ว: ทำให้เล็กลง เหลือแค่คืนก่อนสอบ"], changed: "เดาว่าใช้ 5 นาทีเลือก แต่นับได้ 18 นาที เพราะเปิดหนังสือ 4 เล่มสลับกัน" }),
      send({
        stop: 3,
        at: "2027-01-20T18:50:00+07:00",
        forWho: "ม.6 ที่สอบ 3 วิชาติดกัน",
        happened: "ตัดปฏิทินออก แล้วถามว่าลองคืนไหนได้",
        work: ["ภาพร่าง 2 แบบที่มีรอยแก้", "3 คนจะลองคืนวันจันทร์ 25 ม.ค."],
        board: notes(["แบบที่ 1: เลือก 3 วิชา แล้วบอกว่าเริ่มวิชาไหน", "แบบที่ 2: ปฏิทินทั้งเดือน โดนตัดออก", "3 คนจะลองคืนวันจันทร์ 25 ม.ค."]),
        changed: "เดาว่าคนจะชอบปฏิทิน แต่เขามองหาแค่ปุ่มเริ่ม",
        reaction: "good",
        lastThing: { text: "ถามครูแนะแนว 1 คนว่าให้ลองในห้องได้ไหม", done: "partly" },
      }),
    ],
    notes: [
      note({ stop: 2, at: "2027-01-18T20:30:00+07:00", mentor: "พี่สมมติ 2", saw: "นับเองได้ 18 นาที และเลือกทำให้เล็กลงตามที่เขียนไว้", unseen: "ที่ที่เจอเรื่องนี้ซ้ำๆ แต่ยังไม่มีก็ไม่เป็นไร", question: "นอกจากเพื่อน มีใครเห็นเรื่องนี้ทุกเทอม", oneThing: "ถามครูแนะแนว 1 คนว่าให้ลองในห้องได้ไหม" }),
      note({ stop: 3, at: "2027-01-20T20:40:00+07:00", saw: "3 คนขีดแก้ภาพร่าง และมีวันที่จะลองแล้ว", unseen: "คนอื่นเปิดจากเครื่องของเขาเอง", question: "ถ้าได้ลำดับวิชาที่ผิด เขาจะรู้ได้ยังไง", oneThing: "ให้คนนอกทีม 1 คนลองจากมือถือเขา" }),
    ],
    talk: null,
  },
  // Only an idea: nothing sent, nobody asked, two teammates online. Probably closest to who joins on 4 January.
  {
    id: "h",
    name: "ทีมสมมติ ซ",
    goal: "มีแค่ไอเดีย: อยากช่วยคนที่ลืมรดน้ำแปลงผักของโรงเรียน",
    place: null,
    proofs: {},
    confirmed: [],
    product: null,
    people: ["วี", "ดับเบิลยู"],
    mentors: ["พี่สมมติ 2"],
    stop: 1,
    finished: false,
    stuck: false,
    green: false,
    focus: null,
    foundation: foundation(),
    sends: [],
    notes: [],
    talk: null,
  },
  // Picked a place that staff have not checked yet, so its visit is locked and the rest of its work is not.
  {
    id: "g",
    name: "ทีมสมมติ ช",
    goal: "ช่วยคนที่ทำของหายในโรงเรียน ให้ได้ของคืนเร็วขึ้น",
    place: { name: "ห้องปกครองโรงเรียนสมมติ", checked: false, knownBy: "ครูประจำชั้น" },
    proofs: { 1: "วันอังคาร 19 ม.ค." },
    confirmed: [1],
    product: null,
    people: ["เอส", "ที", "ยู"],
    mentors: ["พี่สมมติ 2"],
    stop: 2,
    finished: false,
    stuck: false,
    green: false,
    focus: { text: "เขียนให้จบ: ถ้าเห็นว่า… เราจะเปลี่ยนเรื่อง", when: "วันเสาร์ 23 ม.ค.", by: "note", block: null },
    foundation: foundation({
      who: { level: "heard", evidence: { text: "3 คนเล่าครั้งล่าสุดที่ของหายได้", item: null }, verdict: null },
      problem: { level: "heard", evidence: { text: "2 ใน 3 คนไม่ได้ของคืน เพราะไม่รู้ว่าต้องถามที่ไหน", item: null }, verdict: null },
    }),
    sends: [
      send({ stop: 1, at: "2027-01-19T19:20:00+07:00", forWho: "คนที่ทำของหายในโรงเรียน", work: ["โน้ตจาก 3 คน", "เลือกห้องปกครอง ส่งให้ทีมงานตรวจแล้ว"], changed: "เดาว่าคนไม่สนใจของหาย แต่ 2 คนเดินถามอยู่ 3 วัน" }),
    ],
    notes: [
      note({ stop: 1, at: "2027-01-20T19:30:00+07:00", saw: "3 คนเล่าครั้งล่าสุดได้ และครูประจำชั้นแนะนำให้แล้ว", unseen: "ของที่หายไปอยู่ที่ไหนบ้าง", question: "ถ้าไปดูแล้วเห็นอะไร ทีมจะเปลี่ยนเรื่อง", oneThing: "เขียนให้จบ: ถ้าเห็นว่า… เราจะเปลี่ยนเรื่อง", when: "วันเสาร์ 23 ม.ค." }),
    ],
    talk: null,
  },
  {
    id: "c",
    name: "ทีมสมมติ ค",
    goal: "ช่วยคนที่ย้ายมาโรงเรียนใหม่ ให้หาห้องเรียนเจอในสัปดาห์แรก",
    place: null,
    proofs: {},
    confirmed: [],
    product: null,
    people: ["เอช", "ไอ"],
    mentors: [],
    stop: 1,
    finished: false,
    stuck: true,
    green: false,
    focus: null,
    foundation: foundation(),
    sends: [],
    notes: [],
    talk: null,
  },
  {
    id: "d",
    name: "ทีมสมมติ ง",
    goal: "ช่วยวงดนตรีโรงเรียน ให้รู้ว่าแต่ละคนควรซ้อมท่อนไหนก่อน",
    place: { name: "ห้องดนตรีโรงเรียนสมมติ", checked: true },
    proofs: { 1: "วันพุธ 6 ม.ค.", 2: "วันศุกร์ 8 ม.ค.", 3: "ครูเลือกวันอังคาร 12 ม.ค.", 4: "วันจันทร์ 11 ม.ค.", 5: "วันอังคาร 12 ม.ค.", 6: "วันจันทร์ 18 ม.ค. ครูบอกว่าใช้ต่อ" },
    confirmed: [6],
    product: product("d", "ซ้อมท่อนนี้", { title: "ท่อนที่ควรซ้อมวันนี้", rows: ["ห้องที่ 9 ถึง 12", "พลาดจังหวะ 3 ครั้ง", "เมื่อวานพลาด 5 ครั้ง"], button: "อัดอีกรอบ" }),
    people: ["เจ", "เค", "แอล"],
    mentors: ["พี่สมมติ 1"],
    stop: 7,
    finished: false,
    stuck: false,
    green: true,
    focus: null,
    foundation: foundation({
      who: { level: "seen", evidence: { text: "ไปดูวงซ้อมในห้องดนตรี 1 ครั้ง", item: null }, verdict: null },
      problem: { level: "seen", evidence: { text: "เห็น 4 คนซ้อมท่อนที่เล่นได้แล้วซ้ำๆ", item: null }, verdict: null },
      today: { level: "heard", evidence: { text: "ครูจดให้ในสมุด สัปดาห์ละครั้ง", item: null }, verdict: null },
      promise: { level: "seen", evidence: { text: "คนลองบอกได้เองว่าจะซ้อมท่อนไหนต่อ", item: null }, verdict: null },
      works: { level: "seen", evidence: { text: "อัดเสียงแล้วได้ท่อนที่พลาดทุกคน", item: null }, verdict: null },
      used: { level: "seen", evidence: { text: "5 คนซ้อมท่อนที่บอกจริง", item: null }, verdict: null },
      back: { level: "seen", evidence: { text: "ครูดนตรีเปิดเอง 3 วันโดยไม่ได้เตือน", item: null }, verdict: null },
    }),
    sends: [
      send({
        stop: 7,
        at: "2027-01-20T19:40:00+07:00",
        forWho: "ครูดนตรีที่ดูแลวงโรงเรียนคนเดียว",
        happened: "ครูดนตรีบอกว่าใช้ต่อ แล้วให้ดูแค่ท่อนที่ยังพลาด",
        work: ["คลิปซ้อมเล่า 3 นาที เปิดของจริงให้ดู", "คำขอ: ขอไปดูวงของอีก 1 โรงเรียน"],
        board: notes(["นาทีที่ 1: เปิดแอป อัดเสียงสด แล้วขึ้นท่อนที่พลาด", "คำขอ: ขอไปดูวงของอีก 1 โรงเรียน", "ตอนแรกให้คะแนนเต็ม 100 ครูไม่ดูคะแนนเลย"]),
        changed: "เดาว่าครูอยากได้คะแนน แต่ครูดูแค่ท่อนที่ยังพลาด",
        reaction: "good",
        lastThing: { text: "ซ้อมเล่าให้คนที่ไม่รู้จักโปรเจกต์ฟัง 1 คน", done: "yes" },
        status: "waiting",
      }),
    ],
    notes: [
      note({
        stop: 6,
        at: "2027-01-19T20:00:00+07:00",
        saw: "พลาดจาก 9 เหลือ 4 ครั้งต่อเพลง นับวิธีเดิม และครูบอกเองว่าใช้ต่อ",
        unseen: "ใช้กับวงอื่นได้ไหม",
        question: "อยากให้คนฟังจำอะไรได้ 1 อย่าง",
        oneThing: "ซ้อมเล่าให้คนที่ไม่รู้จักโปรเจกต์ฟัง 1 คน",
      }),
    ],
    talk: null,
  },
  // The suggestion is wrong here on purpose: the levels point at one block, the evidence at another.
  {
    id: "e",
    name: "ทีมสมมติ จ",
    goal: "ช่วยคนที่หาที่นั่งอ่านหนังสือในห้องสมุดช่วงสอบ ให้รู้ก่อนเดินไปว่าชั้นไหนว่าง",
    place: { name: "ห้องสมุดประชาชนสมมติ", checked: true },
    proofs: { 1: "วันพุธ 6 ม.ค.", 2: "วันอังคาร 12 ม.ค.", 3: "เลือกวันพุธ 20 ม.ค.", 4: "วันเสาร์ 16 ม.ค.", 5: "วันพุธ 20 ม.ค." },
    confirmed: [1, 4],
    product: product("e", "ที่นั่งว่าง", { title: "ห้องสมุดตอนนี้", rows: ["ชั้น 2 ว่าง 14 ที่", "ชั้น 3 ว่าง 6 ที่", "อัปเดตเมื่อ 40 นาทีก่อน"], button: "ดูแผนผังชั้น 2" }),
    people: ["เอ็ม", "เอ็น", "โอ"],
    mentors: ["พี่สมมติ 2"],
    stop: 6,
    finished: false,
    stuck: false,
    green: false,
    focus: null,
    foundation: foundation({
      who: { level: "seen", evidence: { text: "ไปนั่งดูหน้าห้องสมุดในสัปดาห์สอบ 2 เย็น เห็น 12 คนเดินวนหาที่นั่ง", item: null }, verdict: { kind: "confirmed", why: null, mentor: "พี่สมมติ 1", at: "2027-01-12T20:00:00+07:00" } },
      problem: { level: "seen", evidence: { text: "9 ใน 12 คนเดินวนเกิน 10 นาที แล้วกลับบ้านหรือไปร้านกาแฟ", item: null }, verdict: { kind: "confirmed", why: null, mentor: "พี่สมมติ 1", at: "2027-01-12T20:00:00+07:00" } },
      today: { level: "guess", evidence: { text: "น่าจะเดินหาเอง ยังไม่ได้ถามเป็นเรื่องเป็นราว", item: null }, verdict: null },
      promise: { level: "heard", evidence: { text: "4 คนอ่านประโยคแล้วบอกว่าอยากรู้ก่อนเดินขึ้นไป", item: null }, verdict: null },
      works: { level: "seen", evidence: { text: "คนนอกทีม 5 คนเปิดลิงก์แล้วดูจำนวนที่นั่งได้ทุกคน", item: null }, verdict: null },
      used: { level: "seen", evidence: { text: "5 คนลองช่วงเย็นวันสอบ มี 1 คนบอกว่าจะเปิดอีก", item: null }, verdict: null },
    }),
    sends: [
      send({
        stop: 5,
        at: "2027-01-20T21:30:00+07:00",
        forWho: "คนที่หาที่นั่งในห้องสมุดช่วงสอบ",
        happened: "3 คนเดินไปตามแอปแล้วไม่มีที่นั่ง 1 คนไม่เชื่อตัวเลข 1 คนได้นั่ง",
        work: ["โน้ตจากการเดินตาม 5 คน", "ก่อนและหลังแก้สีของแผนผัง"],
        board: notes(["คนที่ 1: แอปบอกว่าชั้น 2 ว่าง เดินขึ้นไปแล้วเต็ม ปิดแอป", "คนที่ 2: ไปชั้น 3 ตามแอป ไม่มีที่ เดินหาเองต่อ", "คนที่ 3: ชั้น 2 ว่างจริง ได้นั่ง บอกว่าจะเปิดอีก", "คนที่ 4: เห็นว่าตัวเลขเก่า เลยไม่ขึ้นไป", "คนที่ 5: ขึ้นไปแล้วเต็ม ถามว่าใครเป็นคนนับ", "แก้แล้ว: เปลี่ยนสีแผนผังให้อ่านง่ายขึ้น"]),
        changed: "ตอนแรกคิดว่าคนจะชอบแผนผัง แต่แทบไม่มีใครกดดู",
        reaction: "lukewarm",
        help: "คนไม่ค่อยเปิดซ้ำ ควรทำแจ้งเตือนเวลามีที่ว่างไหม",
        answer: "ยังไม่ได้ตกลงกัน ตอนนี้คนในทีมผลัดกันเดินนับ",
        lastThing: { text: "ให้ 5 คนลองใช้ตอนเย็นวันสอบ แล้วเดินตามไปดู", done: "yes" },
      }),
    ],
    notes: [
      note({
        stop: 4,
        at: "2027-01-16T15:30:00+07:00",
        saw: "คนนอกทีมเปิดลิงก์แล้วเข้าใจตัวเลขโดยไม่ต้องอธิบาย",
        unseen: "ตัวเลขตรงกับที่นั่งจริงไหม",
        question: "ตัวเลขที่นั่งมาจากไหน แล้วใครเป็นคนอัปเดต",
        oneThing: "ให้ 5 คนลองใช้ตอนเย็นวันสอบ แล้วเดินตามไปดู",
        block: "used",
      }),
    ],
    talk: { at: "2027-01-22T19:00:00+07:00", kind: "evening", mentorId: "angpao" },
  },
  // Each answer reads fine alone; side by side they are for different people. The page never says so.
  {
    id: "f",
    name: "ทีมสมมติ ฉ",
    goal: "ช่วยให้ต้นไม้ที่ปลูกบนระเบียงไม่ตาย",
    place: null,
    proofs: { 1: "วันเสาร์ 9 ม.ค.", 2: "วันพฤหัสบดี 14 ม.ค." },
    confirmed: [1],
    product: null,
    people: ["พี", "คิว", "อาร์"],
    mentors: ["พี่สมมติ 1"],
    stop: 3,
    finished: false,
    stuck: false,
    green: false,
    focus: null,
    foundation: foundation({
      who: { level: "heard", evidence: { text: "คุยกับคนปลูกต้นไม้ 6 คน", item: null }, verdict: null },
      problem: { level: "heard", evidence: { text: "ทุกคนเคยมีต้นไม้ตายเพราะขาดน้ำ", item: null }, verdict: { kind: "confirmed", why: null, mentor: "พี่สมมติ 2", at: "2027-01-13T20:00:00+07:00" } },
      today: { level: "heard", evidence: { text: "ฝากเพื่อนรด หรือตั้งนาฬิกาเตือน", item: null }, verdict: null },
      promise: { level: "heard", evidence: { text: "1 คนดูภาพร่างแล้วถามว่าต้องซื้ออะไรเพิ่มไหม", item: null }, verdict: null },
    }),
    sends: [
      send({
        stop: 1,
        at: "2027-01-09T19:00:00+07:00",
        forWho: "คนที่เพิ่งเริ่มปลูก ยังไม่รู้ว่าต้องรดน้ำบ่อยแค่ไหน",
        work: ["โน้ตจาก 6 คน", "ประโยคปัญหา: คนเพิ่งเริ่มปลูกรดน้ำผิดจังหวะจนต้นไม้ตาย"],
        changed: "ตอนแรกคิดว่าคนลืมรด แต่บางคนรดมากไป",
      }),
      send({
        stop: 2,
        at: "2027-01-15T20:30:00+07:00",
        forWho: "คนที่ปลูกมานานแล้ว แต่ต้องเดินทางไปทำงานหลายวันติดกัน",
        work: ["ตารางเทียบ 6 คน", "เลือกแล้ว: ไปต่อ"],
        changed: "ตอนแรกคิดว่าทุกคนเจอเท่ากัน แต่คนที่ไม่อยู่บ้านเสียต้นไม้ครั้งละหลายต้น",
      }),
      send({
        stop: 3,
        at: "2027-01-19T21:15:00+07:00",
        forWho: "ลูกค้าในแผ่นช่วยคิด: คนเพิ่งเริ่มปลูก",
        work: ["แผ่นช่วยคิด 1 แผ่น", "ภาพร่างหน้าจอแรก"],
        board: notes(["ลูกค้า: คนเพิ่งเริ่มปลูก", "เขาได้อะไร: รู้ว่าวันนี้ต้องรดต้นไหน", "ภาพร่าง: รายชื่อต้นไม้ กับปุ่มรดแล้ว", "คนที่ดูภาพร่าง: ถามว่าต้องซื้ออะไรเพิ่มไหม"]),
        changed: "ตอนแรกจะทำเครื่องรดน้ำ แต่ลองทำแค่แอปเตือนก่อน",
        help: "ภาพร่างแบบนี้พอเอาไปสร้างได้หรือยัง",
        answer: "คนที่ไม่อยู่บ้านหลายวันเสียเยอะสุด",
        lastThing: { text: "เทียบ 6 คนว่าใครเสียต้นไม้บ่อยและเยอะกว่า", done: "yes" },
      }),
    ],
    notes: [
      note({
        stop: 1,
        at: "2027-01-13T20:00:00+07:00",
        mentor: "พี่สมมติ 2",
        saw: "มีโน้ตครบ 6 คน และทุกคนเล่าครั้งล่าสุดที่ต้นไม้ตายได้",
        unseen: "ไปดูที่ไหนได้",
        question: "ใน 6 คนนี้ ใครเสียเยอะสุด",
        oneThing: "เทียบ 6 คนว่าใครเสียต้นไม้บ่อยและเยอะกว่า",
        block: "who",
      }),
    ],
    talk: null,
  },
];

/** What lies on each of those teams' boards now. A block's evidence may point at a piece by id. */
export const SAMPLE_BOARDS: Record<string, BoardItem[]> = {
  a: [
    { id: "time", x: 12, y: 14, width: 164, height: 104, tone: "note", text: "ก่อนใช้: 25 นาที ต่อ 12 ใบ" },
    { id: "same", x: 186, y: 14, width: 162, height: 104, tone: "note", text: "ครูบอกว่าใบตัวอย่าง 3 ใบ เหมือนของจริง" },
    { id: "guess", x: 12, y: 132, width: 164, height: 104, tone: "note", text: "เดาว่าครูจะหยุดตรงเลือกห้องเรียน" },
    { id: "link", x: 186, y: 132, width: 126, height: 160, tone: "sketch", text: "ภาพหน้าจอที่ครูจะใช้" },
  ],
  b: [
    { id: "plan", x: 12, y: 14, width: 164, height: 104, tone: "note", text: "18 นาทีกว่าจะเริ่มอ่าน" },
    { id: "try", x: 186, y: 14, width: 162, height: 104, tone: "note", text: "3 คนจะลองคืนวันจันทร์ 25 ม.ค." },
    { id: "job", x: 12, y: 132, width: 164, height: 128, tone: "note", text: "งานหลัก: เลือก 3 วิชา แล้วรู้ว่าเริ่มวิชาไหน" },
    { id: "link", x: 186, y: 132, width: 126, height: 160, tone: "sketch", text: "หน้าจอแรก" },
  ],
};

/** The two columns of notes on a sample board, in board units. */
const COLUMNS = [12, 186];
const NOTE_W = 162;
/** Fewer letters than a note's line really takes, so the words always fit. Thai marks above and below take no width. */
const NOTE_LINE = 13;

/** A note added in the preview: as tall as its words need, in the column with the most room, under what is there. */
export function newNote(text: string, i: number, board: readonly BoardItem[]): BoardItem {
  const spots = COLUMNS.map((x) => {
    const above = board.filter((item) => item.x < x + NOTE_W && x < item.x + item.width);
    return { x, y: Math.max(14, ...above.map((item) => item.y + item.height + 14)) };
  });
  const lines = Math.ceil(text.replace(/\p{M}/gu, "").length / NOTE_LINE);
  const [left, right] = spots;
  return { id: `new-${i}`, ...(right.y < left.y ? right : left), width: NOTE_W, height: Math.max(104, lines * 24 + 40), tone: "note", text };
}
