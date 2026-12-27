import { SAMPLE_MENTOR } from "./loopSample";
import type { Loop, Voyage } from "./voyage";

/** Made-up teams for the voyage preview. Nothing comes from a real team, and what people did is described, never quoted. */
export const VOYAGE_MENTOR = SAMPLE_MENTOR;

const loop = (part: Omit<Loop, "replies" | "okBy" | "met"> & Partial<Loop>): Loop => ({ replies: [], okBy: null, met: part.landing !== null, ...part });

/** The student side's teams, as a reviewer picks them. */
export const STUDENT_TEAMS: readonly { id: string; label: string }[] = [
  { id: "new", label: "เพิ่งเริ่ม" },
  { id: "real", label: "เคยคุยมาแล้ว" },
  { id: "one", label: "จบรอบ 1" },
  { id: "three", label: "บินมา 3 รอบ" },
  { id: "stuck", label: "อยู่หลุมดำ" },
];

export const SAMPLE_VOYAGES: readonly Voyage[] = [
  // Right after the first class. Loop 1 is picked, nothing is written yet.
  {
    id: "new",
    name: "ทีมสมมติ ก",
    goal: "อยากช่วยคนที่ลืมรดน้ำแปลงผักของโรงเรียน",
    people: ["เอ", "บี"],
    mentors: ["พี่สมมติ 2"],
    before: null,
    loops: [],
    stuck: null,
    now: "2027-01-04T21:00:00+07:00",
  },
  // Met a business owner before it came to us, so it skips our loop 1 and goes out to the next ones.
  {
    id: "real",
    name: "ทีมสมมติ ฉ",
    goal: "ช่วยคนที่หาที่นั่งอ่านหนังสือช่วงสอบ ให้รู้ก่อนเดินไปว่าที่ไหนว่าง",
    people: ["เอ็น", "พี", "คิว"],
    mentors: ["พี่สมมติ 2"],
    before: { circle: "work", role: "เจ้าของร้านกาแฟหน้าโรงเรียน", did: "ชี้ให้ดูว่าช่วงสอบโต๊ะเต็มตั้งแต่ 4 โมง คนที่มาทีหลังเดินกลับไปเลย", think: "ร้านก็เสียลูกค้าจากเรื่องนี้ ไม่ใช่แค่คนหาที่นั่ง" },
    loops: [
      loop({
        captains: ["เอ็น"],
        question: "ร้านอื่นเสียลูกค้าแบบนี้ด้วยไหม",
        why: "ถ้ามีร้านเดียว ก็ไม่มีใครอยากใช้ของเรา",
        way: "ask",
        planets: [1, 2],
        guess: "ร้านอยากบอกว่าโต๊ะว่างกี่โมง",
        circle: "work",
        role: "เจ้าของร้านกาแฟอีก 2 ร้าน",
        day: "2027-01-06",
        landing: null,
      }),
    ],
    stuck: null,
    now: "2027-01-05T20:00:00+07:00",
  },
  // Closed loop 1 in class. No mentor has written back, and the team can still pick loop 2.
  {
    id: "one",
    name: "ทีมสมมติ ข",
    goal: "ช่วยคนที่ย้ายมาโรงเรียนใหม่ ให้หาห้องเรียนเจอในสัปดาห์แรก",
    people: ["ซี", "ดี", "อี", "โอ"],
    mentors: ["พี่สมมติ 2"],
    before: null,
    loops: [
      loop({
        captains: ["ซี", "ดี"],
        question: "เรื่องที่เราอยากแก้ มีใครเจอจริงไหม",
        why: "",
        way: "build",
        planets: [1, 3, 5],
        guess: "คนย้ายมาใหม่อยากได้แผนที่โรงเรียนในมือถือ",
        circle: "near",
        role: "เพื่อนที่เพิ่งย้ายมาเทอมนี้",
        day: "2027-01-08",
        landing: { did: "ลองใช้ภาพแผนที่แล้วยังไปผิดตึก เพราะตารางเรียนบอกแค่เลขห้อง", think: "ที่ขาดคือชื่อตึกในตาราง ไม่ใช่แผนที่", at: "2027-01-09T20:10:00+07:00" },
      }),
    ],
    stuck: null,
    now: "2027-01-09T20:30:00+07:00",
  },
  // Three loops in the log, each further than the last, and the fourth on its way.
  {
    id: "three",
    name: "ทีมสมมติ ค",
    goal: "ช่วยครูห้องสมุดที่ต้องเขียนใบทวงหนังสือทุกวัน ให้เสร็จเร็วขึ้น",
    people: ["เอฟ", "จี", "เอช"],
    mentors: ["พี่สมมติ 1", "พี่สมมติ 2"],
    before: null,
    loops: [
      loop({
        captains: ["เอฟ"],
        question: "เรื่องที่เราอยากแก้ มีใครเจอจริงไหม",
        why: "",
        way: "build",
        planets: [1, 3, 5],
        guess: "ครูห้องสมุดอยากได้แอปยืมหนังสือ",
        circle: "near",
        role: "ครูห้องสมุด",
        day: "2027-01-08",
        landing: { did: "ดูภาพแอปแล้ววางไว้ กลับไปเขียนใบทวงมือต่อ 12 ใบ ใช้ไป 25 นาที", think: "ที่เสียเวลาคือการเขียนใบทวง ไม่ใช่การยืม", at: "2027-01-09T20:00:00+07:00" },
        replies: [{ mentor: "พี่สมมติ 1", text: "25 นาทีนี้นับเองหรือครูบอก รอบหน้าลองไปนั่งดูตอนครูเขียน", at: "2027-01-10T10:00:00+07:00" }],
      }),
      loop({
        captains: ["จี"],
        question: "ครูใช้ใบทวงของเราแทนเขียนมือได้ไหม",
        why: "ถ้าครูใช้ไม่ได้ ที่เหลือก็ไม่มีความหมาย",
        way: "build",
        planets: [2, 4],
        guess: "ครูจะกรอกครบทุกช่อง",
        circle: "near",
        role: "ครูห้องสมุด",
        day: "2027-01-15",
        landing: { did: "ข้ามช่องเบอร์โทร แล้วหยุดนานตรงเลือกห้อง", think: "ช่องเบอร์โทรไม่จำเป็น และควรมีชื่อห้องให้เลือกเลย", at: "2027-01-16T20:00:00+07:00" },
        replies: [{ mentor: "พี่สมมติ 2", text: "เห็นตรงที่ครูหยุดแล้ว ในวันที่ครูรีบจริงๆ จะเป็นยังไง", at: "2027-01-17T11:00:00+07:00" }],
      }),
      loop({
        captains: ["เอช"],
        question: "วันที่งานยุ่ง ครูยังใช้ของเราไหม",
        why: "วันว่างใครก็ลองได้ แต่ครูเขียนใบทวงในวันที่ยุ่ง",
        way: "build",
        planets: [4, 5],
        guess: "ครูจะใช้แทนเขียนมือทั้งหมด",
        circle: "near",
        role: "ครูห้องสมุด",
        day: "2027-01-20",
        landing: { did: "พิมพ์เอง 9 ใบ อีก 3 ใบยังเขียนมือ เพราะไม่มีห้องนั้นให้เลือก", think: "ครูใช้จริงแล้ว ถ้ามีห้องครบก็ไม่ต้องเขียนมือ", at: "2027-01-20T20:30:00+07:00" },
        replies: [{ mentor: "พี่สมมติ 2", text: "ถ้าสัปดาห์หน้าทีมไม่ไปหา ครูจะยังเปิดใช้เองไหม", at: "2027-01-21T09:30:00+07:00" }],
      }),
      loop({
        captains: ["เอฟ"],
        question: "ครูกลับมาใช้เองไหม ถ้าเราไม่ตาม",
        why: "ถ้าต้องตามทุกครั้ง แปลว่าของเรายังไม่ช่วยจริง",
        way: "watch",
        planets: [5, 6],
        guess: "ครูจะเปิดใช้เองวันจันทร์",
        circle: "near",
        role: "ครูห้องสมุด",
        day: "2027-01-25",
        landing: null,
      }),
    ],
    stuck: null,
    now: "2027-01-23T20:30:00+07:00",
  },
  {
    id: "stuck",
    name: "ทีมสมมติ ง",
    goal: "ช่วยคนที่ทำของหายในโรงเรียน ให้ได้ของคืนเร็วขึ้น",
    people: ["ไอ", "เจ"],
    mentors: ["พี่สมมติ 2"],
    before: null,
    loops: [
      loop({ captains: ["ไอ"], question: "เรื่องที่เราอยากแก้ มีใครเจอจริงไหม", why: "", way: "build", planets: [1, 3, 5], guess: "คนทำของหายอยากได้กลุ่มแจ้งของหาย", circle: "near", role: "เพื่อนที่เคยทำของหาย", day: "2027-01-08", landing: null }),
    ],
    stuck: "ถามแล้ว 2 คน ไม่มีใครเดือดร้อนเลย",
    now: "2027-01-08T19:00:00+07:00",
  },
  {
    id: "quiet",
    name: "ทีมสมมติ จ",
    goal: "ช่วยให้ต้นไม้ที่ปลูกบนระเบียงไม่ตาย",
    people: ["เค", "แอล", "เอ็ม"],
    mentors: ["พี่สมมติ 1"],
    before: null,
    loops: [
      loop({ captains: ["เค"], question: "เรื่องที่เราอยากแก้ มีใครเจอจริงไหม", why: "", way: "build", planets: [1, 3, 5], guess: "คนลืมรดน้ำเพราะไม่มีใครเตือน", circle: "near", role: "คนที่ปลูกต้นไม้ในบ้าน", day: "2027-01-08", landing: null }),
    ],
    stuck: null,
    now: "2027-01-11T18:00:00+07:00",
  },
];
