import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";

/**
 * Demo Day guest form copy (HAC-121). Thai first, English beside it, plain and polite:
 * journalists, parents and professors read this. The date, time and place come from
 * ELEMENTAL.demoDay, room and map included.
 */

const D = ELEMENTAL.demoDay;

/** "Saturday 12 December 2026", from the same date the Thai line uses. */
export function demoDayDateEn(): string {
  return new Date(`${D.date}T12:00:00+07:00`).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  });
}

/** Date, time and place, as the page and the confirmation both show them. */
export function demoDayFacts() {
  return {
    dateTh: formatThaiDate(D.date),
    dateEn: demoDayDateEn(),
    time: D.time,
    timeTh: `${D.time} น.`,
    placeTh: D.venueTh,
    placeEn: D.venueEn,
    room: D.room,
    buildingTh: D.buildingTh,
    buildingEn: D.buildingEn,
    mapsUrl: D.mapsUrl,
  };
}

// [TH-REVIEW] Draft copy.
export const GUEST_COPY = {
  title: "ลงทะเบียนผู้ร่วมงาน Elemental Demo Day",
  titleEn: "Elemental Demo Day guest sign-up",
  intro: "กรอกข้อมูลสั้น ๆ เพื่อให้ทีมงานเตรียมป้ายชื่อและต้อนรับทุกท่านได้อย่างราบรื่น ใช้เวลาไม่ถึงสองนาที",
  introEn: "A short form so we can prepare your name tag and welcome you smoothly. It takes under two minutes.",
  name: { th: "ชื่อที่ต้องการให้พิมพ์บนป้ายชื่อ", en: "Name as it should appear on your tag" },
  organisation: { th: "หน่วยงานหรือองค์กร (ถ้ามี)", en: "Organisation (if any)" },
  organisationHint: {
    th: "จะพิมพ์บนป้ายชื่อ เว้นว่างได้ถ้ามาในนามส่วนตัวหรือในฐานะผู้ปกครอง",
    en: "Printed on your tag. Leave blank if you come privately or as a parent.",
  },
  guestType: { th: "คุณมางานในฐานะ", en: "You are coming as" },
  contactHead: { th: "ช่องทางติดต่อ ใส่อย่างใดอย่างหนึ่งก็ได้", en: "How to reach you: one is enough" },
  email: { th: "อีเมล", en: "Email" },
  phone: { th: "เบอร์โทร", en: "Phone" },
  companionsHead: { th: "ผู้ที่มาด้วย (ถ้ามี)", en: "People coming with you (optional)" },
  companionsHint: {
    th: "ถ้ามาคนเดียว ข้ามส่วนนี้ได้ ใส่ชื่อของแต่ละคนเพื่อพิมพ์ป้ายชื่อ ป้ายของผู้ที่มาด้วยจะแสดงหน่วยงานเดียวกับคุณ",
    en: "Skip this if you come alone. Add each person's name for a tag; their tags show the same organisation as yours.",
  },
  companion: { th: "ชื่อบนป้ายชื่อของผู้ที่มาด้วย", en: "Name on their tag" },
  addCompanion: { th: "เพิ่มผู้ที่มาด้วย", en: "Add a person" },
  removeCompanion: { th: "เอาออก", en: "Remove" },
  photo: { th: "ยินดีให้ถ่ายภาพผู้ลงทะเบียนและผู้ที่มาด้วยในงาน", en: "OK for everyone in your party to be in event photos" },
  photoHint: {
    th: "ถ้าไม่เลือก ป้ายชื่อของทุกคนในกลุ่มจะมีสติกเกอร์ ขอไม่ถ่ายภาพ ติดให้ หากแต่ละคนต้องการไม่เหมือนกัน ให้เว้นว่างไว้หรือลงทะเบียนแยกกัน",
    en: "If you leave this unticked, every tag in your party gets a “no photos” sticker. If people in your party prefer differently, leave it unticked or sign up separately.",
  },
  wish: { th: "คุณอยากพบใครหรืออยากเห็นอะไรในงาน Demo Day (ไม่บังคับ)", en: "Who or what would you like to see at Demo Day? (optional)" },
  wishHint: {
    th: "เช่น ทีมที่คุณติดตาม หัวข้อที่สนใจ หรือคนที่อยากพูดคุยด้วย",
    en: "For example a team you follow, a topic you care about, or someone you hope to meet.",
  },
  privacy: "ทีมงานใช้ข้อมูลนี้เพื่อทำป้ายชื่อและเตรียมงาน Demo Day เท่านั้น หากต้องการแก้ไขหรือลบข้อมูล กรุณาแจ้งผู้ประสานงานที่ส่งลิงก์นี้ให้คุณ",
  privacyEn: "We use this only to print name tags and prepare Demo Day. To correct or remove your details, please tell the coordinator who sent you this link.",
  submit: "ลงทะเบียน",
  submitEn: "Sign up",
  sending: "กำลังส่ง… · Sending…",
  doneTitle: "ลงทะเบียนเรียบร้อยแล้ว",
  doneTitleEn: "You are signed up",
  doneNote: "ทีมงานจะเตรียมป้ายชื่อตามที่คุณกรอก ถ้าใส่อีเมลไว้ เราจะส่งอีเมลยืนยันพร้อมแผนที่ให้ และเตือนอีกครั้งก่อนวันงาน หากต้องการแก้ไขชื่อหรือจำนวนผู้ที่มาด้วย กรุณาแจ้งผู้ประสานงานที่ส่งลิงก์นี้ให้คุณ",
  doneNoteEn: "We will prepare name tags from what you entered. If you gave an email, we send a confirmation with the map, and a reminder before the day. To correct a name or the number of people with you, please tell the coordinator who sent you this link.",
  fixMessage: "กรุณาตรวจสอบช่องที่มีข้อความแจ้งเตือน · Please check the fields with a message",
  dateLabel: { th: "วันที่", en: "Date" },
  timeLabel: { th: "เวลา", en: "Time" },
  placeLabel: { th: "สถานที่", en: "Place" },
  mapLink: { th: "เปิดแผนที่", en: "Open map" },
  calendarGoogle: { th: "เพิ่มลง Google Calendar", en: "Add to Google Calendar" },
  calendarFile: { th: "ไฟล์ปฏิทินอื่น ๆ (.ics)", en: "Other calendars (.ics)" },
} as const;
