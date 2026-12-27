import { z } from "zod";

/**
 * The Elemental orientation form (Angpao, 2026-12-04): eleven short questions
 * every participant answers after the orientation call. The questions and
 * their order are Angpao's. Values are short English codes; labels are Thai.
 */

export const ORIENTATION_PATH = "/hackathon/elemental/orientation";

/** Thailand's 77 provinces: Bangkok first, then the rest in Thai order. */
export const THAI_PROVINCES = [
  "กรุงเทพมหานคร",
  "กระบี่",
  "กาญจนบุรี",
  "กาฬสินธุ์",
  "กำแพงเพชร",
  "ขอนแก่น",
  "จันทบุรี",
  "ฉะเชิงเทรา",
  "ชลบุรี",
  "ชัยนาท",
  "ชัยภูมิ",
  "ชุมพร",
  "เชียงราย",
  "เชียงใหม่",
  "ตรัง",
  "ตราด",
  "ตาก",
  "นครนายก",
  "นครปฐม",
  "นครพนม",
  "นครราชสีมา",
  "นครศรีธรรมราช",
  "นครสวรรค์",
  "นนทบุรี",
  "นราธิวาส",
  "น่าน",
  "บึงกาฬ",
  "บุรีรัมย์",
  "ปทุมธานี",
  "ประจวบคีรีขันธ์",
  "ปราจีนบุรี",
  "ปัตตานี",
  "พระนครศรีอยุธยา",
  "พะเยา",
  "พังงา",
  "พัทลุง",
  "พิจิตร",
  "พิษณุโลก",
  "เพชรบุรี",
  "เพชรบูรณ์",
  "แพร่",
  "ภูเก็ต",
  "มหาสารคาม",
  "มุกดาหาร",
  "แม่ฮ่องสอน",
  "ยโสธร",
  "ยะลา",
  "ร้อยเอ็ด",
  "ระนอง",
  "ระยอง",
  "ราชบุรี",
  "ลพบุรี",
  "ลำปาง",
  "ลำพูน",
  "เลย",
  "ศรีสะเกษ",
  "สกลนคร",
  "สงขลา",
  "สตูล",
  "สมุทรปราการ",
  "สมุทรสงคราม",
  "สมุทรสาคร",
  "สระแก้ว",
  "สระบุรี",
  "สิงห์บุรี",
  "สุโขทัย",
  "สุพรรณบุรี",
  "สุราษฎร์ธานี",
  "สุรินทร์",
  "หนองคาย",
  "หนองบัวลำภู",
  "อ่างทอง",
  "อำนาจเจริญ",
  "อุดรธานี",
  "อุตรดิตถ์",
  "อุทัยธานี",
  "อุบลราชธานี",
] as const;

/**
 * ม.1 to ม.6. Same value style as the sign-up form's GRADE_VALUES
 * (registration.ts), which only goes from ม.3, so a sign-up's grade fills
 * this in when it has one.
 */
export const ORIENTATION_GRADES = ["m1", "m2", "m3", "m4", "m5", "m6"] as const;
export type OrientationGrade = (typeof ORIENTATION_GRADES)[number];
export const ORIENTATION_GRADE_LABEL: Record<OrientationGrade, string> = {
  m1: "ม.1",
  m2: "ม.2",
  m3: "ม.3",
  m4: "ม.4",
  m5: "ม.5",
  m6: "ม.6",
};

/** DRAFT: Angpao gave no choices for onsite; these need their OK. */
export const ONSITE_VALUES = ["yes", "no"] as const;
export type Onsite = (typeof ONSITE_VALUES)[number];
export const ONSITE_LABEL: Record<Onsite, string> = { yes: "สนใจ", no: "ไม่สนใจ" };

export const TEAM_FORMED_VALUES = ["self", "at_event", "self_plus_event"] as const;
export type TeamFormed = (typeof TEAM_FORMED_VALUES)[number];
export const TEAM_FORMED_LABEL: Record<TeamFormed, string> = {
  self: "จับเอง",
  at_event: "จับในงาน",
  self_plus_event: "มีทีมอยู่แล้ว หาในงานเพิ่ม",
};

/** Questions 10 and 11 (Angpao, 2026-12-04). DRAFT: Angpao gave no choices; these need their OK. */
export const JOINED_VALUES = ["yes", "no"] as const;
export type Joined = (typeof JOINED_VALUES)[number];
export const JOINED_LABEL: Record<Joined, string> = { yes: "เข้าแล้ว", no: "ยังไม่เข้า" };

export const EXPERIENCE_MIN = 0;
export const EXPERIENCE_MAX = 10;

const text = (max: number) => z.string().trim().min(1).max(max);

export const orientationAnswersSchema = z.object({
  teamName: text(80),
  fullName: text(120),
  experience: z.number().int().min(EXPERIENCE_MIN).max(EXPERIENCE_MAX),
  onsite: z.enum(ONSITE_VALUES),
  province: z.enum(THAI_PROVINCES),
  grade: z.enum(ORIENTATION_GRADES),
  faculty: text(200),
  workshopWish: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  teamFormed: z.enum(TEAM_FORMED_VALUES),
  discordJoined: z.enum(JOINED_VALUES),
  lineOpenchatJoined: z.enum(JOINED_VALUES),
});

export type OrientationAnswers = z.output<typeof orientationAnswersSchema>;

/** What the page fills in: saved answers, or what the sign-up already knows. */
export type OrientationPrefill = Partial<OrientationAnswers>;

/** A sign-up's grade ("m3".."m6" or "other") as one of this form's grades, if it is one. */
export function gradeFromSignup(grade: string | null | undefined): OrientationGrade | undefined {
  return (ORIENTATION_GRADES as readonly string[]).includes(grade ?? "") ? (grade as OrientationGrade) : undefined;
}
