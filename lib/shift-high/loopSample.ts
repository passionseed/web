import { foundation } from "./foundation";
import type { LassoElement } from "./teams";
import type { LoopTeam, Note, Send } from "./loop";

/**
 * Made-up teams for the loop preview. Nothing here comes from a real team or a real student, and the
 * notes describe work rather than quote anyone. The clock is fixed so every visit looks the same.
 */
export const SAMPLE_NOW = "2027-01-21T16:00:00+07:00"; // a Thursday

/** The team the student side of the preview belongs to. */
export const MY_TEAM = "a";

/** Who writes notes in the preview: made up, unlike the booking list (MENTORS). */
export const SAMPLE_MENTOR = "พี่สมมติ 2";

const send = (part: Pick<Send, "stop" | "at" | "work" | "changed"> & Partial<Send>): Send => ({
  block: null,
  reaction: "none",
  help: null,
  answer: null,
  lastThing: null,
  status: "sent",
  ...part,
});
const note = (part: Pick<Note, "stop" | "at" | "saw" | "better" | "question" | "oneThing"> & Partial<Note>): Note => ({
  mentor: "พี่สมมติ 1",
  block: null,
  seen: null,
  ...part,
});

export const SAMPLE_TEAMS: LoopTeam[] = [
  // The case to design for: built and working, people shrug, and the real weakness is who it is for.
  {
    id: "a",
    name: "ทีมสมมติ ก",
    goal: "ช่วยนักเรียนที่อ่านหนังสือสอบไม่ทัน ให้รู้ว่าวันนี้ควรอ่านอะไรก่อน",
    people: ["เอ", "บี", "ซี"],
    stop: 6,
    finished: false,
    stuck: false,
    green: false,
    focus: { text: "แยก 5 คนที่เคยคุยเป็น 2 กลุ่มตามสิ่งที่เขาเจอ แล้วไปคุยกับกลุ่มที่เจอหนักกว่าเพิ่ม 2 คน", by: "note", block: "who" },
    foundation: foundation({
      who: {
        level: "heard",
        evidence: { text: "คุยกับนักเรียน ม.ปลาย 5 คน ทุกคนบอกว่าอ่านไม่ทัน", item: null },
        verdict: { kind: "questioned", why: "5 คนนี้อ่านไม่ทันคนละแบบ ม.4 ติดการบ้าน ม.6 สอบหลายวิชาติดกัน", mentor: "พี่สมมติ 1", at: "2027-01-20T20:20:00+07:00" },
      },
      problem: {
        level: "heard",
        evidence: { text: "4 ใน 5 คนเล่าคืนก่อนสอบครั้งล่าสุดได้", item: null },
        verdict: { kind: "confirmed", why: null, mentor: "พี่สมมติ 1", at: "2027-01-06T20:30:00+07:00" },
      },
      today: {
        level: "seen",
        evidence: { text: "ถ่ายสมุดจดที่ใช้วางแผนอยู่มา 2 เล่ม เจ้าของอนุญาตแล้ว", item: null },
        verdict: { kind: "confirmed", why: null, mentor: "พี่สมมติ 1", at: "2027-01-11T20:15:00+07:00" },
      },
      promise: { level: "heard", evidence: { text: "คนที่ดูภาพร่างเล่ากลับได้ว่าได้แผนอ่านของคืนนี้", item: null }, verdict: null },
      works: {
        level: "seen",
        evidence: { text: "คนนอกทีม 3 คนเปิดลิงก์แล้วทำแผนจนจบเอง", item: "link" },
        verdict: { kind: "confirmed", why: null, mentor: "พี่สมมติ 2", at: "2027-01-16T15:00:00+07:00" },
      },
      used: { level: "seen", evidence: { text: "นั่งดู 5 คนใช้ ทำจบทุกคน แต่มีคนเดียวที่ถามว่าจะใช้ต่อได้ที่ไหน", item: "watch" }, verdict: null },
    }),
    sends: [
      send({
        stop: 1,
        at: "2027-01-05T20:10:00+07:00",
        work: ["โน้ตจากคนที่คุย 5 คน", "ประโยคปัญหา: นักเรียนอ่านหนังสือสอบไม่ทัน เพราะไม่รู้ว่าจะเริ่มวิชาไหนก่อน"],
        changed: "ตอนแรกคิดว่าเพื่อนขี้เกียจ แต่พอคุยแล้ว เขาอยากอ่าน แค่เลือกไม่ถูกว่าเริ่มตรงไหน",
      }),
      send({
        stop: 2,
        at: "2027-01-10T18:30:00+07:00",
        work: ["ตารางวิธีที่ใช้อยู่: จดในสมุด ถามเพื่อน อ่านตามใจ", "เลือกแล้ว: ทำให้เล็กลง เหลือแค่คืนก่อนสอบ"],
        changed: "ตอนแรกจะทำทั้งเทอม แต่ทุกคนที่คุยด้วยวางแผนกันแค่คืนก่อนสอบ",
      }),
      send({ stop: 3, at: "2027-01-12T21:00:00+07:00", work: ["ภาพร่างหน้าจอแรก"], changed: "ตอนแรกจะมีปฏิทิน แต่คนที่ดูมองหาแค่ปุ่มเริ่ม" }),
      send({ stop: 4, at: "2027-01-15T20:00:00+07:00", work: ["ลิงก์ที่ทำแผนอ่านได้จนจบ"], changed: "ตอนแรกให้กรอกทุกวิชา แต่คนกรอกไม่จบ เลยเหลือ 3 วิชา" }),
      send({
        stop: 5,
        at: "2027-01-19T20:40:00+07:00",
        work: ["โน้ตจากการนั่งดู 5 คน", "ก่อนและหลังแก้ปุ่มเริ่ม"],
        changed: "ตอนแรกคิดว่าถ้าใช้ง่ายแล้วคนจะชอบ แต่ทุกคนใช้จบแล้วก็เฉยๆ",
        reaction: "lukewarm",
        help: "คนใช้ได้หมด แต่ไม่มีใครตื่นเต้น ไม่รู้ว่าต้องเพิ่มอะไร",
      }),
    ],
    notes: [
      note({
        stop: 1,
        at: "2027-01-06T20:30:00+07:00",
        saw: "มีโน้ตครบ 5 คน และ 4 คนเล่าครั้งล่าสุดได้",
        better: "ประโยคปัญหาไม่มีวิธีแก้ปนแล้ว",
        question: "คืนก่อนสอบ เขาเปิดอะไรเป็นอย่างแรก",
        oneThing: "ดูว่าตอนนี้แต่ละคนวางแผนอ่านยังไง",
        block: "today",
      }),
      note({
        stop: 2,
        at: "2027-01-11T20:15:00+07:00",
        saw: "มีสมุดจดจริง 2 เล่ม และทีมเลือกทำให้เล็กลงพร้อมเหตุผล",
        better: "ตัดสินใจจากสิ่งที่เห็น ไม่ใช่จากที่ทีมอยากทำ",
        question: "ถ้าเขามีเวลาแค่ 1 นาที หน้าจอแรกควรบอกอะไร",
        oneThing: "วาดหน้าจอแรกลงกระดาษ แล้วเอาไปให้คนที่เคยคุยด้วยดู 1 คน",
        block: "promise",
      }),
      note({
        stop: 4,
        at: "2027-01-16T15:00:00+07:00",
        mentor: "พี่สมมติ 2",
        saw: "คนนอกทีม 3 คนทำแผนจนจบโดยทีมไม่ได้ช่วย",
        better: "ตัดเหลือ 3 วิชา แล้วคนทำจบเร็วขึ้น",
        question: "หลังได้แผนแล้ว เขาเอาไปทำอะไรต่อ",
        oneThing: "นั่งดู 5 คนใช้ แล้วจดว่าหลังใช้เสร็จเขาทำอะไรต่อ",
        block: "used",
      }),
      note({
        stop: 5,
        at: "2027-01-20T20:20:00+07:00",
        saw: "ทุกคนใช้จบ แต่ 4 ใน 5 คนปิดไปเฉยๆ คนที่อยากใช้ต่อเป็น ม.6 ที่มีสอบ 3 วิชาติดกัน",
        better: "ดูคนใช้โดยไม่บอกใบ้เลย และจดแยกทีละคน",
        question: "ถ้าทำให้คนแบบคนที่ 5 คนเดียว จะเปลี่ยนอะไร",
        oneThing: "แยก 5 คนที่เคยคุยเป็น 2 กลุ่มตามสิ่งที่เขาเจอ แล้วไปคุยกับกลุ่มที่เจอหนักกว่าเพิ่ม 2 คน",
        block: "who",
      }),
    ],
    talk: null,
  },
  // The same weakness before any mentor has named it: what a brief must make obvious in 3 minutes.
  {
    id: "b",
    name: "ทีมสมมติ ข",
    goal: "ช่วยร้านอาหารให้รู้ว่าพรุ่งนี้ควรเตรียมของเท่าไหร่",
    people: ["ดี", "อี", "เอฟ", "จี"],
    stop: 6,
    finished: false,
    stuck: false,
    green: false,
    focus: null,
    foundation: foundation({
      who: { level: "guess", evidence: { text: "ร้านอาหารทุกร้านน่าจะเจอเหมือนกัน", item: null }, verdict: null },
      problem: { level: "heard", evidence: { text: "ร้านข้าวในโรงเรียน 2 ร้านเล่าว่าของเหลือทิ้ง", item: null }, verdict: { kind: "confirmed", why: null, mentor: "พี่สมมติ 2", at: "2027-01-09T15:00:00+07:00" } },
      today: { level: "heard", evidence: { text: "ร้านกะจากเมื่อวาน", item: null }, verdict: null },
      promise: { level: "heard", evidence: { text: "คนขายอ่านประโยคแล้วเข้าใจ", item: null }, verdict: null },
      works: { level: "seen", evidence: { text: "คนนอกทีมกรอกจำนวนจานได้จนจบ", item: null }, verdict: null },
      used: { level: "seen", evidence: { text: "ให้ 5 ร้านลอง 3 ร้านเป็นร้านกาแฟที่ไม่มีของเหลือ", item: null }, verdict: null },
    }),
    sends: [
      send({
        stop: 5,
        at: "2027-01-20T21:00:00+07:00",
        work: ["โน้ตจาก 5 ร้านที่ลอง", "ก่อนและหลังแก้ปุ่มบันทึก"],
        changed: "ตอนแรกคิดว่าร้านจะใช้ทุกวัน แต่ส่วนใหญ่กรอกวันเดียวแล้วหยุด",
        reaction: "lukewarm",
        help: "ร้านบอกว่าดี แต่ไม่กรอกต่อ ควรเพิ่มฟีเจอร์อะไร",
        answer: "ยังไม่ได้แยกว่าร้านแบบไหน เห็นแค่ว่าร้านข้าวมีของเหลือ ร้านกาแฟแทบไม่มี",
        lastThing: { text: "ให้ 5 ร้านลองใช้ แล้วจดว่าหยุดกรอกวันไหน", done: "yes" },
      }),
    ],
    notes: [
      note({
        stop: 3,
        at: "2027-01-09T15:00:00+07:00",
        mentor: "พี่สมมติ 2",
        saw: "มีภาพร่าง 2 แบบ และมีคนขายดูแล้ว 1 คน",
        better: "ประโยคสั้นลงจนอ่านครั้งเดียวเข้าใจ",
        question: "ร้านแบบไหนที่ของเหลือเยอะสุด",
        oneThing: "ให้ 5 ร้านลองใช้ แล้วจดว่าหยุดกรอกวันไหน",
        block: "used",
      }),
    ],
    talk: { at: "2027-01-21T19:00:00+07:00", kind: "evening", mentorId: "big" },
  },
  {
    id: "c",
    name: "ทีมสมมติ ค",
    goal: "ช่วยคนที่ย้ายมาโรงเรียนใหม่ ให้หาห้องเรียนเจอในสัปดาห์แรก",
    people: ["เอช", "ไอ"],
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
    goal: "ช่วยคนที่ซ้อมดนตรีที่บ้าน ให้รู้ว่าควรซ้อมท่อนไหนก่อน",
    people: ["เจ", "เค", "แอล"],
    stop: 7,
    finished: false,
    stuck: false,
    green: true,
    focus: null,
    foundation: foundation({
      who: { level: "seen", evidence: { text: "มือใหม่ที่ซ้อมคนเดียว ไปดูที่บ้านพร้อมผู้ปกครอง 2 คน", item: null }, verdict: null },
      problem: { level: "seen", evidence: { text: "เห็นเขาซ้อมท่อนที่เล่นได้แล้วซ้ำๆ", item: null }, verdict: null },
      today: { level: "heard", evidence: { text: "ครูจดให้ในสมุด สัปดาห์ละครั้ง", item: null }, verdict: null },
      promise: { level: "seen", evidence: { text: "คนลองบอกได้เองว่าจะซ้อมท่อนไหนต่อ", item: null }, verdict: null },
      works: { level: "seen", evidence: { text: "อัดเสียงแล้วได้ท่อนที่พลาดทุกคน", item: null }, verdict: null },
      used: { level: "seen", evidence: { text: "5 คนซ้อมท่อนที่บอกจริง", item: null }, verdict: null },
      back: { level: "seen", evidence: { text: "2 คนกลับมาเปิดเองโดยไม่ได้ทักไป", item: null }, verdict: null },
    }),
    sends: [
      send({
        stop: 7,
        at: "2027-01-20T19:40:00+07:00",
        work: ["คลิปซ้อมเล่า 3 นาที เปิดของจริงให้ดู", "คำขอ: ขอลองใช้กับวงของโรงเรียน 1 วง"],
        changed: "ตอนแรกคิดว่าคนอยากได้คะแนน แต่คนที่กลับมาใช้ กลับมาดูแค่ท่อนที่ยังพลาด",
        reaction: "good",
        lastThing: { text: "ซ้อมเล่าให้คนที่ไม่รู้จักโปรเจกต์ฟัง 1 คน", done: "yes" },
        status: "waiting",
      }),
    ],
    notes: [
      note({
        stop: 6,
        at: "2027-01-19T20:00:00+07:00",
        saw: "กลับไปถามครบ 5 คน มี 2 คนเปิดใช้เองโดยไม่ได้ทักไป",
        better: "แยกได้ว่าคนที่กลับมากับไม่กลับมาต่างกันตรงไหน",
        question: "อยากให้คนฟังจำอะไรได้ 1 อย่าง",
        oneThing: "ซ้อมเล่าให้คนที่ไม่รู้จักโปรเจกต์ฟัง 1 คน",
      }),
    ],
    talk: null,
  },
];

/** What lies on the made-up board, in board units (360 wide). A block's evidence may point at one by id. */
export type BoardItem = LassoElement & { text: string; tone: "note" | "sketch" | "plain" };

export const SAMPLE_BOARD: BoardItem[] = [
  { id: "people", x: 16, y: 18, width: 150, height: 96, tone: "note", text: "แยก 5 คนเป็น 2 กลุ่ม: ติดการบ้าน กับ สอบหลายวิชาติดกัน" },
  { id: "new-people", x: 186, y: 18, width: 158, height: 96, tone: "note", text: "คุยเพิ่ม 2 คน กลุ่มที่สอบหลายวิชาติดกัน" },
  { id: "watch", x: 16, y: 134, width: 150, height: 80, tone: "plain", text: "โน้ตจากการนั่งดู 5 คน" },
  { id: "link", x: 186, y: 134, width: 112, height: 144, tone: "sketch", text: "ลิงก์ที่ใช้ได้แล้ว" },
];
