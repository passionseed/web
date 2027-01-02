/**
 * TCAS dates /me may show. Nothing here is from memory: each entry names the official page it was
 * read on and the day it was checked. A date we can't confirm stays out, and a past one hides
 * itself (lib/me/time.ts), so an old entry is harmless until someone deletes it.
 *
 * Keyed by TCAS year. There is no official TCAS71 calendar yet (2 Jan 2027), so there is no 71.
 * The Thai is DRAFT, for Big to edit in place.
 */

const MYTCAS = "https://www.mytcas.com/";
export const MYTCAS_LINK = MYTCAS;

export type TcasDate = {
  what: string;
  /** YYYY-MM-DD, Bangkok. */
  start: string;
  /** Same as start for one day. Null when only the opening day is national. */
  end: string | null;
  source: string;
  /** The day someone last read it on the source. */
  checked: string;
};

export type UniversityWindow = Omit<TcasDate, "what" | "end"> & {
  university: string;
  end: string;
  /** What the closing day alone would get wrong: an hour, or only some faculties. */
  note: string;
};

const CHECKED = "2027-01-02";

/** The national calendar, in date order. */
export const TCAS_DATES: Record<number, TcasDate[]> = {
  70: [
    { what: "สมัครสอบ A-Level", start: "2027-01-14", end: "2027-01-20", source: "https://assets.mytcas.com/70/TCAS70-A-Level.jpg", checked: CHECKED },
    { what: "สอบ TGAT/TPAT2-5", start: "2027-01-30", end: "2027-02-01", source: "https://assets.mytcas.com/70/TCAS70-TGAT-TPAT.jpg", checked: CHECKED },
    { what: "สอบ TPAT1", start: "2027-02-13", end: "2027-02-13", source: MYTCAS, checked: CHECKED },
    { what: "ประกาศผลรอบ 1 Portfolio", start: "2027-03-10", end: "2027-03-10", source: MYTCAS, checked: CHECKED },
    { what: "สอบ A-Level", start: "2027-03-13", end: "2027-03-15", source: "https://assets.mytcas.com/70/TCAS70-A-Level.jpg", checked: CHECKED },
    // Each university sets its own window after this day.
    { what: "รอบ 2 Quota ทยอยเปิดรับ", start: "2027-03-13", end: null, source: MYTCAS, checked: CHECKED },
    { what: "สมัครรอบ 3 Admission", start: "2027-05-07", end: "2027-05-11", source: MYTCAS, checked: CHECKED },
    { what: "รอบ 4 Direct Admission", start: "2027-05-29", end: "2027-06-15", source: MYTCAS, checked: CHECKED },
  ],
};

/** Round 1 (Portfolio) windows at universities whose own page we have read, in closing order. */
export const ROUND_1_WINDOWS: Record<number, UniversityWindow[]> = {
  70: [
    {
      university: "สจล.",
      start: "2027-01-04",
      end: "2027-01-28",
      note: "วิศวะปิด 16:30 น. คณะอื่นปิดเวลาต่างกัน",
      source: "https://www.reg.kmitl.ac.th/TCAS_old/news/files/2570_1_news1_4695_2026_11_09-09-37-15_3952a.pdf",
      checked: CHECKED,
    },
    {
      university: "ม.เกษตร บางเขน รอบ 1.2",
      start: "2027-01-04",
      end: "2027-02-04",
      note: "ปิด 16:00 น.",
      source: "https://www.admission.ku.ac.th/media/announcements/2026/10/01/70_TCAS1_White_Elephant_1.2.pdf",
      checked: CHECKED,
    },
    {
      university: "ม.ขอนแก่น รอบ 1.2",
      start: "2027-02-10",
      end: "2027-02-15",
      note: "เฉพาะคณะที่เปิดรอบนี้",
      source: "https://admissions.kku.ac.th/wp-content/uploads/2026/09/D-2167-TCAS70.pdf",
      checked: CHECKED,
    },
  ],
};
