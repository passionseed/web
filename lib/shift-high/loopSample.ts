import { foundation } from "./foundation";
import { type BoardItem, type LoopTeam, type Note, type Product, type Send } from "./loop";
import { LOOP_ROUTES } from "./loopRoutes";

/**
 * Made-up teams for the loop preview. Nothing here comes from a real team or a real student, and the
 * notes describe work rather than quote anyone. The clock is fixed so every visit looks the same.
 */
export const SAMPLE_NOW = "2027-01-21T16:00:00+07:00"; // a Thursday

/** The team the student side opens with. A mentor's note switches it to the team it was written for. */
export const MY_TEAM = "a";

/** Who writes notes in the preview: made up, unlike the booking list (MENTORS). */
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
  // The case to design for: built and working, people shrug, and the real weakness is who it is for.
  {
    id: "a",
    name: "ทีมสมมติ ก",
    goal: "ช่วยนักเรียนที่อ่านหนังสือสอบไม่ทัน ให้รู้ว่าวันนี้ควรอ่านอะไรก่อน",
    product: product("a", "คืนนี้อ่านอะไร", { title: "คืนนี้อ่านอะไรก่อน", rows: ["1. เคมี บทที่ 3", "2. สังคม บทที่ 1", "3. อังกฤษ คำศัพท์"], button: "เริ่มอ่าน 25 นาที" }),
    people: ["เอ", "บี", "ซี"],
    stop: 6,
    finished: false,
    stuck: false,
    green: false,
    focus: { text: "แยก 5 คนที่เคยคุยเป็น 2 กลุ่มตามสิ่งที่เขาเจอ แล้วไปคุยกับกลุ่มที่เจอหนักกว่าเพิ่ม 2 คน", when: "วันเสาร์ 23 ม.ค.", by: "note", block: "who" },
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
        forWho: "นักเรียน ม.ปลายที่อ่านหนังสือสอบไม่ทัน",
        work: ["โน้ตจากคนที่คุย 5 คน", "ประโยคปัญหา: นักเรียนอ่านหนังสือสอบไม่ทัน เพราะไม่รู้ว่าจะเริ่มวิชาไหนก่อน"],
        changed: "ตอนแรกคิดว่าเพื่อนขี้เกียจ แต่พอคุยแล้ว เขาอยากอ่าน แค่เลือกไม่ถูกว่าเริ่มตรงไหน",
      }),
      send({
        stop: 2,
        at: "2027-01-10T18:30:00+07:00",
        forWho: "นักเรียน ม.ปลาย คืนก่อนสอบ",
        work: ["ตารางวิธีที่ใช้อยู่: จดในสมุด ถามเพื่อน อ่านตามใจ", "เลือกแล้ว: ทำให้เล็กลง เหลือแค่คืนก่อนสอบ"],
        changed: "ตอนแรกจะทำทั้งเทอม แต่ทุกคนที่คุยด้วยวางแผนกันแค่คืนก่อนสอบ",
      }),
      send({ stop: 3, at: "2027-01-12T21:00:00+07:00", forWho: "นักเรียน ม.ปลาย คืนก่อนสอบ", work: ["ภาพร่างหน้าจอแรก"], changed: "ตอนแรกจะมีปฏิทิน แต่คนที่ดูมองหาแค่ปุ่มเริ่ม" }),
      send({ stop: 4, at: "2027-01-15T20:00:00+07:00", forWho: "นักเรียน ม.ปลาย", work: ["ลิงก์ที่ทำแผนอ่านได้จนจบ"], changed: "ตอนแรกให้กรอกทุกวิชา แต่คนกรอกไม่จบ เลยเหลือ 3 วิชา" }),
      send({
        stop: 5,
        at: "2027-01-19T20:40:00+07:00",
        forWho: "นักเรียนทุกคนที่มีสอบ",
        happened: "ทุกคนทำแผนจนจบ แต่ 4 ใน 5 คนปิดไปโดยไม่ถามอะไรต่อ",
        work: ["โน้ตจากการนั่งดู 5 คน", "ก่อนและหลังแก้ปุ่มเริ่ม"],
        board: notes(["คนที่ 1 ม.4: ทำแผนจบ แล้วปิดไป บอกว่าคืนนี้ต้องทำการบ้านก่อน", "คนที่ 2 ม.4: ทำแผนจบ แล้วปิดไป", "คนที่ 3 ม.5: ทำแผนจบ บอกว่ามีสอบวิชาเดียว", "คนที่ 5 ม.6: สอบ 3 วิชาติดกัน ถามว่าจะเปิดใช้อีกได้ที่ไหน"]),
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
        unseen: "ตอนนี้เขาแก้กันยังไง",
        question: "คืนก่อนสอบ เขาเปิดอะไรเป็นอย่างแรก",
        oneThing: "ดูว่าตอนนี้แต่ละคนวางแผนอ่านยังไง",
        block: "today",
      }),
      note({
        stop: 2,
        at: "2027-01-11T20:15:00+07:00",
        saw: "มีสมุดจดจริง 2 เล่ม และทีมเลือกทำให้เล็กลงพร้อมเหตุผล",
        unseen: "คนนอกทีมเข้าใจไอเดียนี้ไหม",
        question: "ถ้าเขามีเวลาแค่ 1 นาที หน้าจอแรกควรบอกอะไร",
        oneThing: "วาดหน้าจอแรกลงกระดาษ แล้วเอาไปให้คนที่เคยคุยด้วยดู 1 คน",
        block: "promise",
      }),
      note({
        stop: 4,
        at: "2027-01-16T15:00:00+07:00",
        mentor: "พี่สมมติ 2",
        saw: "คนนอกทีม 3 คนทำแผนจนจบโดยทีมไม่ได้ช่วย",
        unseen: "ได้แผนแล้ว เขาอ่านตามไหม",
        question: "หลังได้แผนแล้ว เขาเอาไปทำอะไรต่อ",
        oneThing: "นั่งดู 5 คนใช้ แล้วจดว่าหลังใช้เสร็จเขาทำอะไรต่อ",
        block: "used",
      }),
      note({
        stop: 5,
        at: "2027-01-20T20:20:00+07:00",
        saw: "ทุกคนใช้จบ แต่ 4 ใน 5 คนปิดไปเฉยๆ คนที่อยากใช้ต่อเป็น ม.6 ที่มีสอบ 3 วิชาติดกัน",
        unseen: "5 คนนี้เป็นคนกลุ่มเดียวกัน",
        question: "ถ้าทำให้คนแบบคนที่ 5 คนเดียว จะเปลี่ยนอะไร",
        oneThing: "แยก 5 คนที่เคยคุยเป็น 2 กลุ่มตามสิ่งที่เขาเจอ แล้วไปคุยกับกลุ่มที่เจอหนักกว่าเพิ่ม 2 คน",
        when: "วันเสาร์ 23 ม.ค.",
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
    product: product("b", "พรุ่งนี้กี่จาน", { title: "วันนี้ขายไปกี่จาน", rows: ["ข้าวกะเพรา 32", "ข้าวผัด 18", "พรุ่งนี้น่าจะเตรียม 54 จาน"], button: "บันทึก" }),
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
      used: { level: "seen", evidence: { text: "ให้ 5 ร้านที่ที่บ้านรู้จักลอง 3 ร้านเป็นร้านกาแฟที่ไม่มีของเหลือ", item: null }, verdict: null },
    }),
    sends: [
      send({
        stop: 5,
        at: "2027-01-20T21:00:00+07:00",
        forWho: "ร้านอาหารทุกร้าน",
        happened: "ร้านบอกว่าดี แต่ 3 ร้านกรอกวันเดียวแล้วหยุด",
        work: ["โน้ตจาก 5 ร้านที่ลอง", "ก่อนและหลังแก้ปุ่มบันทึก"],
        board: notes(["ร้านข้าวแกงในโรงเรียน: ของเหลือทุกวัน กรอกครบ 5 วัน", "ร้านข้าวหน้าโรงเรียน: ของเหลือบางวัน กรอก 3 วัน", "ร้านกาแฟ 1: แทบไม่มีของเหลือ กรอกวันเดียว", "ร้านกาแฟ 2: ทำตามสั่ง กรอกวันเดียว", "ร้านกาแฟ 3: ทำตามสั่ง กรอกวันเดียว", "แก้แล้ว: ย้ายปุ่มบันทึกมาไว้ล่างสุด กดง่ายขึ้น"]),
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
        unseen: "ร้านแบบไหนเจอบ่อยสุด",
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
    product: null,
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
    product: product("d", "ซ้อมท่อนนี้", { title: "ท่อนที่ควรซ้อมวันนี้", rows: ["ห้องที่ 9 ถึง 12", "พลาดจังหวะ 3 ครั้ง", "เมื่อวานพลาด 5 ครั้ง"], button: "อัดอีกรอบ" }),
    people: ["เจ", "เค", "แอล"],
    stop: 7,
    finished: false,
    stuck: false,
    green: true,
    focus: null,
    foundation: foundation({
      who: { level: "seen", evidence: { text: "ไปดูคนในชมรมดนตรีของโรงเรียนซ้อมคนเดียว 2 คน", item: null }, verdict: null },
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
        forWho: "มือใหม่ที่ซ้อมดนตรีคนเดียวที่บ้าน",
        happened: "2 คนกลับมาเปิดเอง แล้วดูแค่ท่อนที่ยังพลาด",
        work: ["คลิปซ้อมเล่า 3 นาที เปิดของจริงให้ดู", "คำขอ: ขอลองใช้กับวงของโรงเรียน 1 วง"],
        board: notes(["นาทีที่ 1: เปิดแอป อัดเสียงสด แล้วขึ้นท่อนที่พลาด", "คำขอ: ขอลองใช้กับวงของโรงเรียน 1 วง เป็นเวลา 2 สัปดาห์", "ตอนแรกให้คะแนนเต็ม 100 คนที่กลับมาไม่ดูคะแนนเลย"]),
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
        unseen: "ทีมเล่าเรื่องนี้ให้คนนอกฟังได้ไหม",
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
    product: product("e", "ที่นั่งว่าง", { title: "ห้องสมุดตอนนี้", rows: ["ชั้น 2 ว่าง 14 ที่", "ชั้น 3 ว่าง 6 ที่", "อัปเดตเมื่อ 40 นาทีก่อน"], button: "ดูแผนผังชั้น 2" }),
    people: ["เอ็ม", "เอ็น", "โอ"],
    stop: 6,
    finished: false,
    stuck: false,
    green: false,
    focus: null,
    foundation: foundation({
      who: { level: "seen", evidence: { text: "ไปนั่งดูหน้าห้องสมุดโรงเรียนสัปดาห์สอบ 2 เย็น เห็น 12 คนเดินวนหาที่นั่ง", item: null }, verdict: { kind: "confirmed", why: null, mentor: "พี่สมมติ 1", at: "2027-01-12T20:00:00+07:00" } },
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
    product: null,
    people: ["พี", "คิว", "อาร์"],
    stop: 4,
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
        unseen: "ใครเสียต้นไม้เยอะสุด",
        question: "ใน 6 คนนี้ ใครเสียเยอะสุด",
        oneThing: "เทียบ 6 คนว่าใครเสียต้นไม้บ่อยและเยอะกว่า",
        block: "who",
      }),
    ],
    talk: null,
  },
];

/** What lies on the made-up team's board now. A block's evidence may point at one by id. */
export const SAMPLE_BOARD: BoardItem[] = [
  { id: "watch", x: 12, y: 14, width: 164, height: 80, tone: "note", text: "โน้ตจากการนั่งดู 5 คน" },
  { id: "fifth", x: 186, y: 14, width: 162, height: 104, tone: "note", text: "คนที่ 5: ม.6 สอบ 3 วิชาติดกัน อยากใช้อีก" },
  { id: "start", x: 12, y: 108, width: 164, height: 80, tone: "note", text: "แก้ปุ่มเริ่มแล้ว เห็นง่ายขึ้น" },
  { id: "link", x: 186, y: 132, width: 126, height: 160, tone: "sketch", text: "ภาพหน้าจอที่ใช้ได้แล้ว" },
];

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
