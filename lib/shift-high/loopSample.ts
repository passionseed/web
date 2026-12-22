import type { LassoElement } from "./teams";
import type { LoopTeam } from "./loop";

/**
 * Made-up teams for the loop preview. Nothing here comes from a real team or a real student, and the
 * notes describe work rather than quote anyone. The clock is fixed so every visit looks the same.
 */
export const SAMPLE_NOW = "2027-01-14T16:00:00+07:00"; // a Thursday

/** The team the student side of the preview belongs to. */
export const MY_TEAM = "a";

/** The made-up mentor who writes notes in the preview. */
export const SAMPLE_MENTOR = "พี่สมมติ 2";

export const SAMPLE_TEAMS: LoopTeam[] = [
  {
    id: "a",
    name: "ทีมสมมติ ก",
    goal: "ช่วยเพื่อนที่อ่านหนังสือสอบไม่ทัน ให้รู้ว่าวันนี้ควรอ่านอะไรก่อน",
    people: ["เอ", "บี", "ซี"],
    stop: 3,
    finished: false,
    stuck: false,
    green: false,
    focus: { text: "วาดหน้าจอแรกลงกระดาษ แล้วเอาไปให้คนที่เคยคุยด้วยดู 1 คน", by: "note" },
    sends: [
      {
        stop: 1,
        at: "2027-01-05T20:10:00+07:00",
        work: ["โน้ตจากคนที่คุย 5 คน", "ประโยคปัญหา: ม.6 ที่มีสอบหลายวิชาติดกัน ไม่รู้ว่าจะเริ่มวิชาไหนก่อน"],
        changed: "ตอนแรกคิดว่าเพื่อนขี้เกียจ แต่พอคุยแล้ว เขาอยากอ่าน แค่เลือกไม่ถูกว่าเริ่มตรงไหน",
        help: "ไม่แน่ใจว่าประโยคนี้ยังกว้างไปไหม",
        lastThing: null,
        status: "sent",
      },
      {
        stop: 2,
        at: "2027-01-10T18:30:00+07:00",
        work: ["ตารางวิธีที่ใช้อยู่: จดในสมุด ถามเพื่อน อ่านตามใจ", "เลือกแล้ว: ทำให้เล็กลง เหลือแค่คืนก่อนสอบ"],
        changed: "ตอนแรกจะทำทั้งเทอม แต่ทุกคนที่คุยด้วยวางแผนกันแค่คืนก่อนสอบ",
        help: "เลือกไม่ได้ว่าจะเริ่มจากหน้าไหน",
        lastThing: { text: "ถามเพิ่มอีก 2 คนว่าคืนก่อนสอบเขาทำอะไรเป็นอย่างแรก", done: "yes" },
        status: "sent",
      },
    ],
    notes: [
      {
        stop: 1,
        at: "2027-01-06T20:30:00+07:00",
        mentor: "พี่สมมติ 1",
        saw: "มีโน้ตครบ 5 คน เป็นเรื่องที่เกิดขึ้นจริง 4 คน อีก 1 คนเป็นความเห็น",
        better: "ประโยคปัญหาบอกได้แล้วว่าใคร จากเดิมที่เขียนว่านักเรียนทุกคน",
        question: "คืนก่อนสอบ เขาเปิดอะไรเป็นอย่างแรก",
        oneThing: "ถามเพิ่มอีก 2 คนว่าคืนก่อนสอบเขาทำอะไรเป็นอย่างแรก",
        seen: [true, true],
      },
      {
        stop: 2,
        at: "2027-01-11T20:15:00+07:00",
        mentor: "พี่สมมติ 1",
        saw: "มีวิธีที่ใช้อยู่ 3 วิธี และทีมเลือกทำให้เล็กลงพร้อมเหตุผล แต่ยังไม่มีตัวเลขว่าเสียเวลาเท่าไหร่",
        better: "ตัดสินใจจากสิ่งที่ได้ยิน ไม่ใช่จากที่ทีมอยากทำ",
        question: "ถ้าเขามีเวลาแค่ 1 นาที หน้าจอแรกควรบอกอะไร",
        oneThing: "วาดหน้าจอแรกลงกระดาษ แล้วเอาไปให้คนที่เคยคุยด้วยดู 1 คน",
        seen: [false, true],
      },
    ],
    talk: null,
  },
  {
    id: "b",
    name: "ทีมสมมติ ข",
    goal: "ช่วยร้านข้าวในโรงเรียนให้รู้ว่าพรุ่งนี้ควรทำกี่จาน",
    people: ["ดี", "อี", "เอฟ", "จี"],
    stop: 5,
    finished: false,
    stuck: false,
    green: false,
    focus: null,
    sends: [
      {
        stop: 4,
        at: "2027-01-13T21:00:00+07:00",
        work: ["ลิงก์ที่เปิดจากมือถือได้", "โน้ต: คนนอกทีม 1 คนกรอกจำนวนจานได้จนจบ ติดที่ปุ่มบันทึก"],
        changed: "ตอนแรกคิดว่าต้องมีกราฟ แต่คนที่ลองดูแค่ตัวเลขเดียว",
        help: "หาร้านที่ยอมให้นั่งดูตอนใช้ไม่ได้",
        lastThing: { text: "ตัดเหลืองานหลักอย่างเดียว แล้วส่งลิงก์ให้คนนอกทีมลอง", done: "partly" },
        status: "sent",
      },
    ],
    notes: [
      {
        stop: 3,
        at: "2027-01-09T15:00:00+07:00",
        mentor: "พี่สมมติ 2",
        saw: "มีภาพร่าง 2 แบบ และมีคนขายดูแล้ว 1 คน",
        better: "ประโยคสั้นลงจนอ่านครั้งเดียวเข้าใจ",
        question: "ถ้าตัดเหลือปุ่มเดียว จะเหลือปุ่มไหน",
        oneThing: "ตัดเหลืองานหลักอย่างเดียว แล้วส่งลิงก์ให้คนนอกทีมลอง",
        seen: [true, true],
      },
    ],
    talk: { at: "2027-01-14T19:00:00+07:00", kind: "evening" },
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
    sends: [
      {
        stop: 7,
        at: "2027-01-13T19:40:00+07:00",
        work: ["คลิปซ้อมเล่า 3 นาที เปิดของจริงให้ดู", "คำขอ: ขอลองใช้กับวงของโรงเรียน 1 วง"],
        changed: "ตอนแรกคิดว่าคนอยากได้คะแนน แต่คนที่กลับมาใช้ กลับมาดูแค่ท่อนที่ยังพลาด",
        help: null,
        lastThing: { text: "ซ้อมเล่าให้คนที่ไม่รู้จักโปรเจกต์ฟัง 1 คน", done: "yes" },
        status: "waiting",
      },
    ],
    notes: [
      {
        stop: 6,
        at: "2027-01-12T20:00:00+07:00",
        mentor: "พี่สมมติ 1",
        saw: "กลับไปถามครบ 5 คน มี 2 คนเปิดใช้เองโดยไม่ได้ทักไป",
        better: "แยกได้ว่าคนที่กลับมากับไม่กลับมาต่างกันตรงไหน",
        question: "อยากให้คนฟังจำอะไรได้ 1 อย่าง",
        oneThing: "ซ้อมเล่าให้คนที่ไม่รู้จักโปรเจกต์ฟัง 1 คน",
        seen: [true, true],
      },
    ],
    talk: null,
  },
];

/** What lies on the made-up board, in board units (360 wide). */
export type BoardItem = LassoElement & { text: string; tone: "note" | "sketch" | "plain" };

export const SAMPLE_BOARD: BoardItem[] = [
  { id: "promise", x: 16, y: 18, width: 156, height: 92, tone: "note", text: "ช่วย ม.6 เลือกว่าคืนนี้อ่านอะไรก่อน ใน 1 นาที" },
  { id: "sketch", x: 16, y: 128, width: 112, height: 150, tone: "sketch", text: "ภาพร่างหน้าจอแรก" },
  { id: "reaction", x: 146, y: 150, width: 132, height: 104, tone: "note", text: "คนที่ดูภาพร่าง: หาปุ่มเริ่มไม่เจอ" },
  { id: "later", x: 214, y: 22, width: 130, height: 76, tone: "plain", text: "ไอเดียที่เก็บไว้ก่อน" },
];
