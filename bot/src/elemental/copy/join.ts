import { ELEMENT_LABELS, type ElementKey } from "../../../../lib/elemental/core/index";

/**
 * /join and the element picker (E12). Functional placeholders only: every
 * Thai line waits for a native review before the event ([TH-REVIEW]). No
 * marketing copy, never a name, a contact or the code the person typed.
 */

function label(element: ElementKey): string {
  const l = ELEMENT_LABELS[element];
  return `${l.th} (${l.en})`;
}

export const JOIN = {
  // The "can't see your team room?" button under the #start-here welcome (Big, 2026-12-05). [TH-REVIEW] every line.
  roomHelpButton: "ไม่เห็นห้องทีม? กดตรงนี้",
  homeButton: "เปิดหน้าหลักบนเว็บ",
  roomHelpNotLinked: (username: string) =>
    [
      `Discord บัญชีนี้ (**${username}**) ยังไม่ได้เชื่อมกับการสมัครบนเว็บ บอทเลยยังไม่รู้ว่าคุณอยู่ทีมไหน`,
      "1. กดปุ่ม \"เปิดหน้าหลักบนเว็บ\" ด้านล่าง แล้วเข้าสู่ระบบด้วยอีเมลที่ใช้สมัคร (รหัสจะส่งไปที่อีเมลนั้น)",
      `2. กดปุ่ม "เข้า Discord ด้วยบัญชีของเรา" แล้วเลือก Discord บัญชีนี้ (**${username}**)`,
      "เสร็จแล้วห้องทีมจะขึ้นภายในไม่กี่นาที ถ้ายังไม่ขึ้น กดปุ่มนี้อีกครั้ง",
    ].join("\n"),
  roomHelpStaff: "บัญชีนี้เป็นทีมงาน ทีมงานไม่มีห้องทีมของตัวเอง",
  roomHelpNoTeam: "เชื่อมบัญชีแล้ว แต่ยังไม่มีทีม สร้างทีมหรือเข้าทีมเพื่อนได้ที่หน้าหลักบนเว็บ แล้วห้องทีมจะขึ้นเอง",
  roomHelpRoom: (channelId: string) =>
    `ห้องทีมของคุณ: <#${channelId}>\nถ้ากดแล้วยังเข้าไม่ได้ รอ 1-2 นาที บอทกำลังเพิ่มคุณเข้าห้อง แล้วกดปุ่มนี้อีกครั้ง`,
  roomHelpPending: "ทีมของคุณยังไม่มีห้อง บอทกำลังสร้างให้ ลองกดปุ่มนี้อีกครั้งในอีกไม่กี่นาที",

  // [TH-REVIEW] /join command description (max 100 characters). Every student sees it, and most have no code:
  // they connect Discord on their seat page. "Only if staff gave you a code: ..."
  commandDescription: "สำหรับคนที่ได้รหัสจากทีมงานเท่านั้น ยืนยันตัวตนเพื่อเข้าห้องอื่น ๆ ของกิจกรรม",
  // [TH-REVIEW] the code option's description.
  codeDescription: "รหัส 8 ตัวที่ได้จากทีมงาน เช่น ABCD-EFGH",
  // [TH-REVIEW] /el picker description (staff tool).
  pickerDescription: "โพสต์ปุ่มเลือกธาตุในห้อง start-here",

  // [TH-REVIEW] /join used outside #start-here.
  wrongChannel: (channelId: string) => `ใช้ /join ในห้อง <#${channelId}> เท่านั้น`,
  // [TH-REVIEW] the code field looks like contact info; never repeats what was typed.
  codeLooksLikeContact: "ช่อง code ดูเหมือนมีข้อมูลติดต่อ ไม่ต้องใส่ข้อมูลส่วนตัว ใส่แค่รหัส 8 ตัวจากทีมงาน",

  // [TH-REVIEW] code not found (typo, or not 8 characters).
  unknownCode: "ไม่พบรหัสนี้ ตรวจรหัส 8 ตัวอีกครั้ง ถ้ายังไม่ได้ ให้แจ้งทีมงาน",
  // [TH-REVIEW] code already used by another account.
  codeUsed: "รหัสนี้ถูกใช้ไปแล้ว ถ้าไม่ใช่คุณที่ใช้ แจ้งทีมงานได้เลย",
  // [TH-REVIEW] code belongs to another edition (e.g. a rehearsal code in the real server).
  wrongEdition: "รหัสนี้ใช้กับเซิร์ฟเวอร์นี้ไม่ได้",
  // [TH-REVIEW] code belongs to another event's registration.
  wrongEvent: "รหัสนี้เป็นของกิจกรรมอื่น ใช้กับเซิร์ฟเวอร์นี้ไม่ได้",
  // [TH-REVIEW] registration is no longer paid (cancelled or pending).
  notPaid: "การสมัครของรหัสนี้ยังไม่ได้จ่ายเงิน หรือถูกยกเลิกไปแล้ว แจ้งทีมงานได้เลย",
  // [TH-REVIEW] the registration behind the code is gone.
  registrationNotFound: "ไม่พบการลงทะเบียนของรหัสนี้ แจ้งทีมงานได้เลย",
  // [TH-REVIEW] this Discord account already joined (with another code, or staff linked it).
  alreadyClaimed: "บัญชีนี้ยืนยันตัวตนไว้แล้ว ไม่ต้องใช้รหัสอีก",

  // [TH-REVIEW] claim done and the Paid role is on.
  joined: "ยืนยันตัวตนเรียบร้อย ถ้ายังไม่มีทีม ไปกดปุ่มเลือกธาตุในห้อง start-here ได้เลย",
  // [TH-REVIEW] same person ran /join again with the same code.
  joinedAgain: "ยืนยันตัวตนไว้แล้ว ถ้ายังไม่มีทีม ไปกดปุ่มเลือกธาตุในห้อง start-here ได้เลย",
  // [TH-REVIEW] appended when the member already picked an element.
  currentElement: (element: ElementKey) => `ธาตุของคุณตอนนี้: ${label(element)}`,
  // [TH-REVIEW] claim done but the bot could not add the role; staff were told.
  rolePending: "ยืนยันตัวตนเรียบร้อย แต่ตอนนี้บอทยังเปิดห้องอื่นให้ไม่ได้ แจ้งทีมงานไปแล้ว",

  // [TH-REVIEW] the public picker message in #start-here (no mentions): for people with no team yet;
  // needs Discord connected on the seat page first.
  pickerPost:
    "ยังไม่มีทีม? กดเลือกธาตุที่สนใจไว้ก่อนได้เลย ทีมงานจะใช้ช่วยจัดทีมให้ (ต้องกดปุ่ม \"เข้า Discord ด้วยบัญชีของเรา\" ในหน้าที่นั่งบน passionseed.org ก่อน)\n" +
    "มีทีมแล้ว? ธาตุเป็นของทั้งทีม เปลี่ยนได้ที่หน้าทีมบน passionseed.org ปุ่มในห้องนี้ใช้เปลี่ยนไม่ได้",
  // [TH-REVIEW] picker button label.
  pickerButton: (element: ElementKey) => label(element),
  // [TH-REVIEW] staff: picker posted.
  pickerPosted: (channelId: string) => `โพสต์ปุ่มเลือกธาตุแล้วใน <#${channelId}>`,
  // [TH-REVIEW] staff: no channel to post the picker in.
  pickerNoChannel: "ยังไม่ได้ตั้งห้อง start_here และใช้คำสั่งนี้ที่นี่ไม่ได้",

  // [TH-REVIEW] element picked and the role set.
  picked: (element: ElementKey) => `ธาตุของคุณตอนนี้: ${label(element)}`,
  // [TH-REVIEW] element saved but the bot could not change roles; staff were told.
  pickRolePending: (element: ElementKey) =>
    `บันทึกธาตุ ${label(element)} แล้ว แต่ตอนนี้บอทยังเปลี่ยน role ให้ไม่ได้ ทีมงานได้รับแจ้งแล้ว`,
  // [TH-REVIEW] picker click before connecting Discord on the seat page.
  notClaimed: "ไปกดปุ่ม \"เข้า Discord ด้วยบัญชีของเรา\" ในหน้าที่นั่งของคุณบน passionseed.org ก่อน (ลิงก์อยู่ในอีเมลยืนยันการสมัคร) แล้วค่อยมาเลือกธาตุ",
  // [TH-REVIEW] picker click while on a team: the team picks or switches its element itself until hand-in (#562).
  onTeam:
    "คุณอยู่ในทีมแล้ว ธาตุเป็นของทั้งทีม ทุกคนในทีมเลือกหรือเปลี่ยนได้ถึงก่อนส่งงาน ที่ https://www.passionseed.org/hackathon/elemental/home/element หรือปุ่มในห้องทีม",

  // [TH-REVIEW] staff alert: Discord refused a role change (role hierarchy, 403).
  staffRoleForbidden:
    "บอทเพิ่มหรือถอด role ให้สมาชิกไม่ได้ (Discord ตอบ 403) ย้าย role ของบอทให้อยู่เหนือ Paid และ role ธาตุทั้ง 5 ใน Server Settings > Roles และให้สิทธิ์ Manage Roles",
  // [TH-REVIEW] staff alert: Discord refused a role change for another reason (after retries).
  staffRoleFailed: "บอทเพิ่มหรือถอด role ให้สมาชิกไม่สำเร็จ (Discord ขัดข้อง) ตรวจ role ของสมาชิกที่เพิ่งใช้ /join หรือกดเลือกธาตุ แล้วแก้ใน Server Settings",
  // [TH-REVIEW] staff alert: a role id is missing from elemental_settings.
  staffRoleMissing: (key: string) => `ยังไม่ได้ตั้ง role "${key}" ใน elemental_settings บอทจึงให้ role นี้กับสมาชิกไม่ได้`,
} as const;
