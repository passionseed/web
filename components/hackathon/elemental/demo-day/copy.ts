import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";

/**
 * Demo Day guest form copy (HAC-121). Thai first, English beside it, plain and polite:
 * journalists, parents and professors read this. The date, time and place come from
 * ELEMENTAL.demoDay; the room is not confirmed, so it is not shown.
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
    placeTh: D.venueTh,
    placeEn: D.venueEn,
  };
}

// [TH-REVIEW] Draft copy.
export const GUEST_COPY = {
  title: "ลงทะเบียนผู้ร่วมงาน Demo Day",
  titleEn: "Demo Day guest sign-up",
  intro: "กรอกข้อมูลสั้น ๆ เพื่อให้ทีมงานเตรียมป้ายชื่อและต้อนรับคุณได้ถูกต้อง ใช้เวลาไม่ถึงสองนาที",
  introEn: "A short form so we can print your name tag and know who is in the room. It takes under two minutes.",
  name: { th: "ชื่อที่ต้องการให้พิมพ์บนป้ายชื่อ", en: "Name as it should appear on your tag" },
  organisation: { th: "หน่วยงานหรือองค์กร (ถ้ามี)", en: "Organisation (if any)" },
  guestType: { th: "คุณมางานในฐานะ", en: "You are coming as" },
  contactHead: { th: "ช่องทางติดต่อ ใส่อย่างใดอย่างหนึ่งก็ได้", en: "How to reach you: one is enough" },
  email: { th: "อีเมล", en: "Email" },
  phone: { th: "เบอร์โทร", en: "Phone" },
  companionsHead: { th: "ผู้ที่มาด้วย", en: "People coming with you" },
  companionsHint: {
    th: "ใส่ชื่อของแต่ละคน เพื่อพิมพ์ป้ายชื่อให้ครบ",
    en: "Add each person's name so every one of you gets a tag.",
  },
  companion: { th: "ชื่อบนป้ายชื่อของผู้ที่มาด้วย", en: "Name on their tag" },
  addCompanion: { th: "เพิ่มผู้ที่มาด้วย", en: "Add a person" },
  removeCompanion: "เอาออก",
  photo: { th: "ยินดีให้ถ่ายภาพของฉันและผู้ที่มาด้วยในงาน", en: "OK to be in event photos (everyone in your party)" },
  photoHint: {
    th: "ถ้าไม่เลือก ป้ายชื่อจะมีสติกเกอร์ ขอไม่ถ่ายภาพ ติดให้",
    en: "If you leave this unticked, your tag gets a “no photos” sticker.",
  },
  wish: { th: "คุณอยากพบใครหรืออยากเห็นอะไรในงาน Demo Day (ไม่บังคับ)", en: "Who or what would you like to see at Demo Day? (optional)" },
  privacy: "ทีมงานใช้ข้อมูลนี้เพื่อทำป้ายชื่อและเตรียมงาน Demo Day เท่านั้น",
  privacyEn: "We use this only to print name tags and prepare Demo Day.",
  submit: "ลงทะเบียน",
  submitEn: "Sign up",
  sending: "กำลังส่ง…",
  doneTitle: "ลงทะเบียนเรียบร้อยแล้ว",
  doneTitleEn: "You are signed up",
  doneNote: "ทีมงานจะเตรียมป้ายชื่อตามที่คุณกรอก",
  doneNoteEn: "We will prepare name tags from what you entered.",
  dateLabel: { th: "วันที่", en: "Date" },
  timeLabel: { th: "เวลา", en: "Time" },
  placeLabel: { th: "สถานที่", en: "Place" },
} as const;
