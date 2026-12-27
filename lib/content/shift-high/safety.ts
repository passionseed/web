/**
 * The safety rules for SHIFT High, in one place. Every page that sends a student to meet someone, or a
 * mentor to meet a team, shows these and writes none of its own.
 *
 * The strict rule holds until Big names the adult who checks places: students talk only to family,
 * people at school and people their family knows. It matches the class sheets for January 2027.
 * Every Thai line is a DRAFT until Big rewrites it.
 */

/** Who checks a place, and where to ask, until Big names the adult. */
export const CHECKER = "ทีมงาน PassionSeed (รอใส่ชื่อ)";
export const ASK_AT = "ถามได้ใน #คุยกัน-รอบ1";

/** SAFETY_TOP at a glance, in the same order. Always in view where a team meets someone; the full rules are one tap away. DRAFT */
export const SAFETY_GLANCE = ["รอทีมงานตรวจก่อน", "ไม่ไปคนเดียว", "รู้สึกไม่ดี ออกมาเลย", "บอกตอนถึงและกลับ"] as const;

/** What the adult who checks a place must know before a team may go. All of them, or the team stays. DRAFT: Big decides the list. */
export const PLACE_CHECKS = ["คนที่บ้านหรือโรงเรียนของทีมรู้จักที่นี่", "มีคนอื่นอยู่ด้วย และไปในเวลาทำการ", "รู้แล้วว่าใครไปกับทีม"] as const;

/** The three that matter most, then the one testers kept missing. */
export const SAFETY_TOP: readonly string[] = [
  // Every place, known or not: this path sends teams to watch real work.
  `รอ${CHECKER} ตรวจก่อน ถึงจะไปที่ไหนได้ ${ASK_AT}`,
  "ไม่ไปคนเดียว มีเพื่อนในทีม ผู้ปกครอง หรือครูไปด้วย",
  "รู้สึกไม่ดี ออกมาได้เลย ไม่มีผลกับงานทีม",
  "ถึงแล้วบอก กลับแล้วบอก ในห้องของทีม",
];

/**
 * For the voyage. Teams meet real people, not only their inner circle (Big, 27 Dec: "real people yes! expose to real
 * world"), so the rules say how to do it safely instead of who is not allowed. The team's own mentor says yes before a
 * first meeting; that this is the mentor's job is our pick, not yet Big's. Every line is a DRAFT.
 */
export const VOYAGE_SAFETY = {
  /** The closed row. Said as something to do, not as a warning (Big, 27 Dec: the icons made it scary). */
  meet: { title: "ก่อนไปเจอเขา", hint: "ชวนเพื่อนไปด้วย บอกที่บ้านก่อน" },
  post: { title: "ก่อนโพสต์", hint: "คุยในคอมเมนต์ ไม่บอกข้อมูลส่วนตัว" },
  groups: [
    {
      label: "ไปเจอคนใหม่",
      lines: [
        "บอกพี่ก่อน แล้วรอพี่ตอบว่าไปได้",
        SAFETY_TOP[1],
        "เจอที่ที่เขาทำงาน หรือที่ที่มีคนอื่นอยู่ ในเวลาทำการ ไม่ไปบ้านเขา ไม่ขึ้นรถเขา",
        "บอกที่บ้านว่าไปไหน กี่โมง กับใคร กลับยังไง",
        ...SAFETY_TOP.slice(2),
      ],
    },
    {
      label: "โพสต์ถาม",
      lines: [
        "คุยในคอมเมนต์ หรือในกลุ่มแชตที่มีพี่อยู่ด้วย",
        "ไม่บอกเบอร์ ไลน์ส่วนตัว โรงเรียน หรือที่อยู่ของใครในทีม",
        "มีคนทักส่วนตัวมา ชวนเขาเข้ากลุ่ม หรือไม่ต้องตอบ แล้วบอกพี่",
        "ไม่ไปเจอคนจากโพสต์ ถ้าพี่ยังไม่ได้บอกว่าไปได้",
      ],
    },
    {
      /** From the class guide's safety rules. */
      label: "ขอก่อนทุกครั้ง",
      lines: ["บอกเขาว่าไม่สะดวกก็ไม่เป็นไร หยุดตอนไหนก็ได้", "ถ้าเป็นเด็ก ขอผู้ปกครองของเขาด้วย", "ถามเรื่องงานของเขา ไม่ถามเรื่องการถูกทำร้าย หรือปัญหาเงินในบ้าน", "ไม่อัดเสียง ไม่ถ่ายรูปคน", "ถ้าเขาเล่าเรื่องน่าเป็นห่วง ไม่ต้องถามต่อ บอกพี่วันนั้นเลย"],
    },
    {
      /** Care work is full of health, so it has its own lines instead of a ban on the subject. */
      label: "เรื่องสุขภาพ หรือคุยกับคนดูแล",
      lines: [
        "ถามเรื่องงานดูแล เช่น “วันนี้ทำอะไรบ้าง ตรงไหนใช้เวลามากสุด”",
        "ถ้าเขาทำงานในบ้านคนอื่น คุยทางวิดีโอคอลกลุ่ม หรือเจอที่ศูนย์ดูแล ไม่ไปที่บ้านนั้น",
        "ไม่ถามว่าคนที่เขาดูแลเป็นโรคอะไร ถ้าเขาเล่าเอง ฟังได้ แต่ไม่จดชื่อ โรค หรือยา",
        "ให้คนดูแลเป็นคนลองของ ไม่ให้คนป่วยลอง และไม่แนะนำเรื่องการรักษา",
      ],
    },
    {
      label: "ไม่ทำเด็ดขาด",
      lines: ["ไม่เซ็นอะไร และไม่รับเงิน ถ้าเขาให้ ถามที่บ้านก่อน", "ไม่เอาชื่อจริง เบอร์ หรือข้อมูลส่วนตัวของใครมาใส่ที่นี่หรือบนบอร์ด"],
    },
  ],
} as const;

/** The rest, folded right under them, in the order a student needs them. At most four short lines each. */
export const SAFETY_GROUPS: readonly { label: string; lines: readonly string[] }[] = [
  {
    label: "ก่อนไป",
    lines: [
      "คุยได้เฉพาะคนในบ้าน คนที่โรงเรียน และคนที่ครอบครัวรู้จัก",
      "บอกที่บ้านว่าไปไหน กี่โมง กับใคร กลับยังไง",
      "นัดในที่ที่มีคนอื่นอยู่ และในเวลาทำการ",
    ],
  },
  {
    label: "ตอนอยู่ที่นั่น",
    lines: ["ขอเขาก่อนจดคำพูดไปใช้ ถ่ายรูป อัดเสียง หรือเอ่ยชื่อ"],
  },
  {
    label: "ไม่ทำเด็ดขาด",
    lines: [
      "ไม่นัด ไม่ไป และไม่โทรหาคนที่ไม่มีใครในบ้านหรือโรงเรียนรู้จัก",
      "ไม่แลกไลน์ส่วนตัว คุยในกลุ่มที่มีพี่อยู่ด้วย",
      "ไม่เซ็นอะไร และไม่รับเงิน ถ้าเขาให้ ถามที่บ้านก่อน",
      "ไม่เอาชื่อจริง เบอร์ หรือข้อมูลส่วนตัวของใครมาใส่บอร์ด",
    ],
  },
];

/** The same rule in one line, for the AI coach. */
export const WHO_TO_MEET_LINE = "ฉันคุยได้เฉพาะคนในบ้าน คนที่โรงเรียน และคนที่ครอบครัวรู้จัก และต้องมีเพื่อนในทีมหรือผู้ใหญ่ที่บ้านไปด้วย ห้ามแนะนำให้ไปหาหรือโทรหาคนที่ไม่รู้จัก";

/** When only one student turns up: never one adult and one student alone, by voice or in private chat. */
export const ONE_STUDENT = {
  /** The mentor's rule at a glance. */
  glance: "น้องมาคนเดียว กลับมาห้องรวมที่มีผู้ใหญ่ 2 คน",
  student: "ถ้าวันนั้นมาคนเดียว ไปคุยในห้องรวมที่มีพี่อยู่ 2 คน หรือพิมพ์คุยใน #คุยกัน-รอบ1 แทน",
  mentor: [
    "มีน้องมาคนเดียว: ไม่เข้าห้องทีมคนเดียว เรียกกลับมาห้องรวมที่มีผู้ใหญ่ 2 คน",
    "ถ้ามีผู้ใหญ่คนเดียว พิมพ์คุยใน #คุยกัน-รอบ1 ห้ามคุยเสียงสองต่อสอง คุยเสียงได้เมื่อมีคนที่สามเข้ามา",
  ],
} as const;
