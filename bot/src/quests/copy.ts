/**
 * Every word the SHIFT High quest bot says, in one place for review.
 *
 * Thai first (students are Thai high schoolers). House rules from AGENTS.md:
 * no em dashes, never talk down, no ed-tech jargon, no unconfirmed promises
 * about rewards. Have the Thai checked by several reviewers before a pilot.
 */
import { escapeHeading, escapeMarkdown } from "discord.js";

import { NEWS_MISSED } from "./newsCopy";

/** A web address, left exactly as written so it still opens in full. */
const WEB_ADDRESS = /(https?:\/\/\S+)/;

/**
 * Escapes a student's text for display and caps its length. Mention syntax is
 * broken up too: allowedMentions already stops pings, this stops look-alikes.
 * Outside web addresses, "[" is escaped so no student text forms a masked
 * link, and a word joiner follows a "/" that starts a word, so "/admin" in a
 * student's words never turns into a clickable bot command (it looks the same).
 */
export function safe(text: string | null | undefined, max = 300): string {
  if (!text) return "";
  const clipped = text.length > max ? `${text.slice(0, max - 1)}…` : text;
  return escapeMarkdown(clipped)
    .replace(/@(everyone|here)/g, "@\u200b$1")
    .replace(/<([@#&])/g, "<\u200b$1")
    .split(WEB_ADDRESS)
    .map((part, n) => (n % 2 === 1 ? part : part.replace(/\[/g, "\\[").replace(/(^|[^\w:/])\/(?=[a-z])/gi, "$1/\u2060")))
    .join("");
}

/**
 * A student's title for a staff post, where a link could be mistaken for the
 * team's own: square brackets become full-width look-alikes (web addresses
 * included, which safe() leaves as written, and a backslash cannot undo
 * them), then safe(). No masked link can open or close inside it. Callers
 * keep the title out of any link's text too.
 */
export function inertTitle(text: string | null | undefined, max = 80): string {
  return safe(text?.replace(/\[/g, "\uff3b").replace(/\]/g, "\uff3d"), max);
}

export function clip(text: string, max = 1900): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function bkkDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short" });
}

export const STATE: Record<string, string> = {
  active: "กำลังทำ",
  paused: "พักไว้",
  submitted: "รอรีวิว",
  clarification: "ขอข้อมูลเพิ่ม",
  approved: "ผ่านแล้ว",
  declined: "ยังไม่ผ่าน",
  appealed: "อุทธรณ์อยู่",
  archived: "เก็บแล้ว",
};

export const ROUTE: Record<string, string> = {
  software: "ซอฟต์แวร์",
  creative: "งานสร้างสรรค์",
  service: "บริการ",
  other: "อื่นๆ",
};

export const OWNERSHIP_ITEM: Record<string, { label: string; hint: string }> = {
  access: {
    label: "เข้าถึงงานได้เอง",
    hint: "คุณเข้าบัญชีหรือที่เก็บงานได้เอง และกู้คืนได้โดยไม่ต้องพึ่งพี่เลี้ยงคนเดียว",
  },
  export: { label: "สำรองหรือส่งออกได้", hint: "มีสำเนางาน และรู้ว่าจะทำต่อหลังจบแคมป์ยังไง" },
  team: { label: "ทีมตกลงกันแล้ว", hint: "ใครทำอะไร ตัดสินใจกันยังไง และถ้ามีคนออกจะเป็นยังไง" },
  costs: { label: "ค่าใช้จ่ายและสิทธิ์", hint: "รู้ค่าใช้จ่าย ข้อจำกัด และสิทธิ์ใช้โค้ด ภาพ เพลง หรือของอื่นๆ ที่ใช้" },
  portability: { label: "ย้ายไปทำที่อื่นได้", hint: "ลองย้ายจริง และรู้ว่ามีส่วนไหนที่ยังย้ายไม่ได้" },
};

export const OWNERSHIP_STATE: Record<string, string> = {
  not_checked: "ยังไม่ได้เช็ก",
  demonstrated: "ทำได้แล้ว",
  needs_help: "ต้องการความช่วยเหลือ",
  not_applicable: "ไม่เกี่ยว (มีเหตุผล)",
};

/** One icon per checklist state, for the compact checklist and its buttons. */
export const OWNERSHIP_ICON: Record<string, string> = {
  not_checked: "⬜",
  demonstrated: "✅",
  needs_help: "🆘",
  not_applicable: "➖",
};

export const T = {
  // Gates and the fallback error: what happened on the first line, what to do on the second.
  // DRAFT (2026-11-30): the mentors are พี่บิ๊ก and พี่เปา, never a generic พี่เลี้ยง (founder).
  generic: "มีบางอย่างผิดพลาด ลองใหม่อีกครั้งได้\nถ้ายังไม่ได้ บอกพี่บิ๊กหรือพี่เปาในห้อง help ได้เลย",
  /** Heading of a friendly "not yet" (a gate or an expected state), shown without the error colour. */
  notYetTitle: "✋ ยังทำไม่ได้",
  btnRetry: "🔁 ลองอีกครั้ง",
  // DRAFT (2026-11-30).
  notEligible: "ตอนนี้ SHIFT High quests เปิดให้เฉพาะกลุ่มนำร่อง\nถ้าคิดว่าควรได้ใช้ ถามพี่บิ๊กหรือพี่เปาในห้อง help ได้เลย",
  pilotClosed: "ตอนนี้ SHIFT High quests ยังไม่เปิดให้ใช้",
  notStarted: "เริ่มด้วย /start ก่อนนะ ใช้เวลาไม่ถึงนาที",
  staffOnly: "คำสั่งนี้สำหรับทีมพี่เลี้ยงที่ได้รับสิทธิ์เท่านั้น",
  /** News added with schema 19; deepfire (the deep fire's lobby, schema 22) is DRAFT for the Thai review. */
  adminVoiceCoworkingOnly:
    "ใช้ห้องเสียงได้แค่ coworking และ deepfire ส่วน help, staff, celebrate, live และ news ต้องเป็นห้องข้อความ (news ใช้ห้องประกาศได้) และ suggest ต้องเป็นฟอรัมหรือห้องข้อความ",
  adminCoworkingPrivate:
    "นักเรียนยังมองไม่เห็นหรือเข้าห้องเสียงนี้ไม่ได้ เลือกห้องที่นักเรียนเข้าได้ กองไฟบนเกาะจะได้ไม่โชว์คนในห้องส่วนตัว",
  /** /admin channel kind:live: the bot keeps one post there, so it must be a plain text channel. */
  adminLiveText: "ห้องเกาะสดต้องเป็นห้องข้อความ",
  adminSuggestType: "ห้องเสนอไอเดียต้องเป็นฟอรัมหรือห้องข้อความ",
  /** /admin channel kind:suggest: the website links every student there. DRAFT copy. */
  adminSuggestPrivate: "นักเรียนยังมองไม่เห็นหรือโพสต์ในห้องนี้ไม่ได้ เลือกห้องที่นักเรียนเข้าไปเสนอไอเดียได้",
  adminForumSuggestOnly: "ฟอรัมใช้ได้กับ suggest เท่านั้น ห้องอื่นเลือกห้องข้อความ (coworking เป็นห้องเสียงได้)",
  adminLiveBotPerms:
    "บอทยังโพสต์ในห้องนี้ไม่ได้ ให้บอทมีสิทธิ์ดูห้อง ส่งข้อความ แนบไฟล์ และอ่านประวัติข้อความในห้องนี้ก่อน (ปักหมุดข้อความได้ด้วยจะดีที่สุด)",
  // /admin channel kind:news, the nightly island news card (schema 19, news.ts).
  adminNewsType: "ห้องข่าวเกาะต้องเป็นห้องข้อความหรือห้องประกาศ",
  adminAnnouncementNewsOnly: "ห้องประกาศใช้ได้กับ news เท่านั้น ห้องอื่นเลือกห้องข้อความ",
  adminNewsPrivate: "นักเรียนยังมองไม่เห็นห้องนี้หรืออ่านแชตย้อนหลังไม่ได้ เปิดสิทธิ์ดูห้องและอ่านประวัติข้อความให้นักเรียนก่อน",
  adminNewsBotPerms: "บอทยังโพสต์ในห้องนี้ไม่ได้ เปิดสิทธิ์ดูห้อง ส่งข้อความ แนบไฟล์ และอ่านประวัติข้อความให้บอทก่อน",
  done: "เรียบร้อย",
  cancelled: "ยกเลิกแล้ว ไม่มีอะไรถูกบันทึกหรือโพสต์",

  /** Shown under a private card's title: nobody else sees it. */
  onlyYou: "เห็นแค่คุณ",

  // /start before starting: the island's story, five pages with a moving
  // picture each (../story.ts), stepped with ▶ and ◀. The prologue comes from
  // the invite (lore bible sections 1 and 16); pages 2 to 5 are the web story's
  // four panels (lore bible section 9), each split into short lines. "ลงแปลง",
  // never "ปลูก" (the house test rejects ลูก inside it). No Demo Day date: the
  // story never loads the season. The last page holds the two ways in.
  // DRAFT for the multi-model Thai review: every storyPages line, the three buttons, btnBoard.
  storyPages: [
    {
      title: "🌅 วันที่ 7",
      text: "7 วันของ SHIFT จบลง\nคุณมีโปรเจกต์จริงหนึ่งชิ้นอยู่ในมือ\n\nตกเย็น ขวดใบหนึ่งลอยมาเกยฝั่ง\nในขวดมีตั๋วเขียนว่า **เจอกันบนเกาะ**",
      alt: "เกาะ SHIFT ตอนเย็น คลื่นซัดเบาๆ เรือลำเล็กจอดอยู่ริมฝั่ง",
    },
    {
      title: "🏝️ เช้าวันแรก",
      text: "ได้เจอกันบนเกาะแล้ว\n\nที่ดินยังว่าง\nรอโปรเจกต์ที่คุณถือมา",
      alt: "เกาะ SHIFT ตอนเช้า ที่ดินยังว่าง มีลานกลางเกาะกับบ่อน้ำ",
    },
    {
      title: "🌱 ลงแปลง",
      text: "โปรเจกต์ของคุณลงแปลงแล้ว\n\nจากนี้ได้โตต่อ\nแม้ 7 วันของ SHIFT จะจบไปแล้ว",
      alt: "ต้นกล้าหนึ่งต้น เจ้าของโปรเจกต์ยืนถือค้อนอยู่ข้างๆ",
    },
    {
      title: "🌳 โตทีละขั้น",
      text: "ต้นไม้โตทีละขั้น\nเมื่อพี่บิ๊กหรือพี่เปายืนยันงานแต่ละขั้น\n\nทั้งสิ่งที่คุณสร้างให้คนได้ลองใช้จริง\nและการช่วยเพื่อนบนเกาะ",
      alt: "ต้นไม้ที่โตขึ้นแล้ว เจ้าของโปรเจกต์ยืนอยู่ข้างต้นไม้ อีกคนกำลังลองใช้งานบนโทรศัพท์",
    },
    {
      title: "🏮 คืนเทศกาล",
      text: "ปลายซีซันคือคืนเทศกาล Demo Day\nทั้งเกาะมาโชว์งานด้วยกัน\nจบซีซันแล้ว ต้นไม้ทุกต้นก็ยังอยู่\n\n**แปลงของคุณรออยู่**",
      alt: "เกาะตอนกลางคืน ต้นไม้หลายต้น โคมไฟส่องแสง ธงเทศกาลเหนือลานกลางเกาะ",
    },
  ],
  storyNext: "ถัดไป ▶",
  storyBack: "◀ ก่อนหน้า",
  storySkip: "ข้าม",
  /** The agreement in one line, visible before anyone presses start. */
  introPromise: "🔒 สมัครใจทุกอย่าง · บันทึกเป็นส่วนตัวเป็นค่าเริ่มต้น · ไม่บันทึกเสียงหรือภาพหน้าจอ",
  /** DRAFT: the link to the web island, where the story plays. */
  btnBoard: "🌐 ขึ้นเกาะบนเว็บ",
  rulesTitle: "ℹ️ ตกลงกันก่อน",
  rules: (coins: boolean) =>
    [
      "• **สมัครใจ** พัก ปรับ หรือเปลี่ยนเควสต์ได้ทุกเมื่อ ไม่มีการหักอะไร",
      "• **ส่วนตัวก่อน** บันทึกความคืบหน้าเป็นส่วนตัวเป็นค่าเริ่มต้น จะโพสต์อะไร ต้องให้คุณดูตัวอย่างและกดยืนยันก่อนเสมอ",
      // DRAFT (2026-11-30, 20261130150000): time together in voice counts now, so "nothing in voice is timed" no
      // longer holds. What is kept is each student's minutes per day with someone, never a channel, audio or who.
      "• **เวลาในห้องเสียง** บอทนับแค่นาทีที่คุณอยู่ในห้องเสียงกับเพื่อน ครบ 15 นาทีนับเป็นวันที่ลงมือ ไม่บันทึกเสียง ข้อความ หรือภาพหน้าจอ",
      // DRAFT (2026-11-30): no coin talk; the island hides the shop and wallet (components/shift/island/entries.ts).
      "• **ติดตรงไหน** ใช้ /help ได้ตลอด",
      // Coins only while staff turn them on: the island hides the wallet and the shop this season.
      ...(coins ? ["• **Passioncoin** ได้จากงานที่ผ่านการรีวิวตามกติกาที่ประกาศไว้ ดูกติกาและยอดของคุณได้ที่ /coins"] : []),
      "• **ข้อมูลของคุณ** ดู ส่งออก หรือขอลบได้ที่ /data",
    ].join("\n"),
  btnRules: "ℹ️ กติกาและความเป็นส่วนตัว",
  /** Starts here in Discord; the web island is the other way in. DRAFT. */
  startButton: "🌱 เริ่มใน Discord",
  // After start: one step, claim a plot. How the island works, the festival and
  // what comes after the season moved to 📖 (I.how, I.howSeason). DRAFT.
  startedTitle: "🌅 ถึงเกาะแล้ว",
  started: "ก่อนอื่น จับจองที่ดินให้โปรเจกต์ของคุณ\nจะใช้โปรเจกต์จาก SHIFT หรือเริ่มเรื่องใหม่ที่อยากทำก็ได้",
  startedFine: "ยังไม่ได้เลือกเรื่องก็ไม่เป็นไร รอเพื่อนชวนเข้าทีมก็ได้",
  /** /start again, with a plot already: back to the island. DRAFT. */
  returnedTitle: "🏝️ คุณอยู่บนเกาะแล้ว",
  returned: "ต้นไม้ของคุณรออยู่ ไปดูกันเลย",
  btnIsland: "🏝️ ไปที่เกาะ",
  btnNewProject: "🌱 จับจองที่ดิน",
  btnBrowse: "ดูเควสต์",
  btnPropose: "เสนอเควสต์เอง",

  // Projects
  projectNewTitle: "สร้างโปรเจกต์",
  projectName: "ชื่อโปรเจกต์",
  projectRoute: "เส้นทาง",
  projectAmbition: "อยากให้มันทำอะไรให้ใคร (ไม่บังคับ)",
  projectCreatedTitle: "✅ สร้างโปรเจกต์แล้ว",
  projectCreated: (name: string) => `🌳 **${safe(name, 80)}** เป็นโปรเจกต์ปัจจุบันของคุณแล้ว`,
  projectInviteHint: "ชวนเพื่อนร่วมทีมได้ด้วย /project invite",
  projectNone: "ยังไม่มีโปรเจกต์ สร้างได้ด้วย /project new",
  /** /project list with nothing yet: the card has the create button. */
  projectEmpty: "ยังไม่มีโปรเจกต์ สร้างใหม่ได้เลย หรือรอเพื่อนชวนเข้าทีมก็ได้",
  projectListTitle: "🌳 โปรเจกต์ของคุณ",
  projectCurrent: "⭐ ปัจจุบัน",
  projectInviteFrom: (who: string | null) => `คำชวนจาก ${safe(who, 60)}`,
  projectPick: "เลือกโปรเจกต์ที่จะทำตอนนี้",
  projectSwitched: "✅ เปลี่ยนโปรเจกต์ปัจจุบันแล้ว",
  /** Title of the "invite sent" card, for projects and squads. */
  inviteSent: "📨 ส่งคำชวนแล้ว",
  projectInvited: (who: string) => `${who} จะเห็นคำชวนใน /inbox และต้องกดตอบรับเอง`,
  projectJoined: "เข้าร่วมโปรเจกต์แล้ว",
  projectDeclined: "ปฏิเสธคำชวนแล้ว",
  projectLeft: "🚪 ออกจากโปรเจกต์แล้ว",
  projectLeaveConfirm: (name: string) => `🚪 ออกจาก ${safe(name, 80)} ใช่ไหม`,
  projectLeaveKeeps: "บันทึกส่วนตัวของคุณยังอยู่",
  projectTeam: (members: string) => `👥 ${members}`,
  projectPending: " (รอตอบรับ)",
  projectQuests: "📋 **เควสต์**",
  projectNoQuests: "ยังไม่มี",
  projectOwnership: (bar: string, done: number, total: number) => `🔑 ความเป็นเจ้าของ ${bar} **${done}**/${total} ข้อ`,
  btnLeave: "ออกจากโปรเจกต์",
  btnAccept: "ตอบรับ",
  btnDecline: "ปฏิเสธ",
  btnCancel: "ยกเลิก",
  btnChecklist: "🔑 เช็กลิสต์",
  ownershipTitle: "🔑 เช็กลิสต์ความเป็นเจ้าของ",
  ownershipOf: (name: string, bar: string, done: number, total: number) =>
    `🌳 **${safe(name, 80)}** · ${bar} **${done}**/${total} ข้อ`,
  ownershipWhy: "ช่วยให้คุณทำงานนี้ต่อได้เองหลังจบแคมป์",
  // DRAFT (2026-11-30).
  ownershipFine: "ข้อไหนติด เลือก 🆘 แล้วพี่บิ๊กหรือพี่เปาจะเห็นในคิว ห้ามส่งรหัสผ่าน โทเคน หรือภาพหน้าจอบัญชีส่วนตัว",
  ownershipPick: "เลือกข้อที่จะอัปเดต",
  ownershipNote: "เล่าสั้นๆ (ไม่ต้องใส่รหัสผ่านหรือข้อมูลบัญชี)",
  ownershipMentorHeld: "งานอยู่ในบัญชีที่พี่เลี้ยงถือ",
  ownershipContinuation: "ถ้าใช่ จะทำต่อเองได้ยังไง",
  ownershipSaved: "✅ บันทึกแล้ว",
  // DRAFT (2026-11-30).
  ownershipHelp: "ส่งเรื่องให้พี่บิ๊กหรือพี่เปาแล้ว ดูสถานะได้ใน /inbox",
  ownershipUpdateTitle: "อัปเดตเช็กลิสต์",

  // Quests
  browseTitle: "🧭 เควสต์ตัวอย่าง",
  browseIntro: "เควสต์เหล่านี้เป็นตัวอย่าง ไม่ต้องทำตามลำดับ เลือกที่เข้ากับคุณ",
  browsePick: "เลือกเควสต์เพื่อดูรายละเอียด",
  rewardNone: "ยังไม่มีเหรียญสำหรับเควสต์นี้",
  rewardLine: (amount: number, cap: number | null) =>
    `รีวิวผ่านได้ ${amount} Passioncoin${cap ? ` (สูงสุด ${cap} ครั้งต่อคน)` : ""}`,
  btnChoose: "เลือกเควสต์นี้",
  btnBack: "← กลับ",
  /** Opens a template's routes, examples, reflection question and support. */
  btnTplMore: "ℹ️ วิธีทำและตัวอย่าง",
  tplEvidence: "หลักฐาน",
  tplRoutes: "ทำได้หลายแบบ",
  tplExamples: "ตัวอย่าง",
  tplReflection: "คำถามสะท้อนคิด",
  tplSupport: "ความช่วยเหลือ",
  tplRepeatable: "ทำซ้ำได้ถ้าเรียนรู้ต่างจากเดิม",
  tplEligibility: "เงื่อนไข",
  alreadyTaken: "คุณมีงานนี้อยู่แล้ว ดูได้ใน /island กด 📋 งานที่ส่งไว้",
  chooseTitle: "ตั้งเป้าของคุณ",
  goal: "เป้าหมายของคุณ",
  nextStep: "ก้าวถัดไปที่ทำได้เลย",
  criteria: "จะรู้ได้ยังไงว่าเสร็จ (หลักฐานที่ตกลงกัน)",
  reviewDate: "วันที่อยากให้รีวิว (ไม่บังคับ เช่น 2026-12-01)",
  chosenTitle: "✅ เริ่มเควสต์แล้ว",
  /** Under the quest's name; the 📋 button sits right below. */
  chosenNote: "จะพัก ปรับเป้า หรือเปลี่ยนเมื่อไหร่ก็ได้ ที่ 📋 งานที่ส่งไว้",
  proposeTitle: "เสนอเควสต์ของคุณ",
  proposeName: "ชื่อเควสต์",
  proposeWhy: "ทำไมเรื่องนี้สำคัญกับคุณ",
  proposedTitle: "✅ บันทึกเควสต์แล้ว",
  proposed: "เริ่มทำได้เลย",
  proposedCoins: "ถ้าอยากให้เควสต์นี้ได้เหรียญ พี่บิ๊กหรือพี่เปาจะตกลงขอบเขตและหลักฐานกับคุณก่อนส่งงาน",
  statusEmpty: "ยังไม่มีงานที่เปิดอยู่ ถึงขั้นไหนแล้ว กด 🌟 ถึงขั้นต่อไปแล้ว ใน /island ได้เลย",
  statusPick: "เลือกเควสต์",
  overdue: "เลยวันที่ตั้งไว้แล้ว ไม่เป็นไร ปรับวัน ลดขนาด ขอความช่วยเหลือ หรือพักไว้ก่อนก็ได้",
  btnSubmit: "📤 ส่งงาน",
  btnSubmitAgain: "📤 ส่งฉบับใหม่",
  btnResize: "✏️ ปรับเป้า",
  btnPause: "⏸️ พักไว้",
  btnResume: "▶️ ทำต่อ",
  btnWithdraw: "↩️ ถอนการส่ง",
  btnAppeal: "⚖️ ขออุทธรณ์",
  btnArchive: "🗄️ เก็บเควสต์",
  btnHelp: "🙋 ขอความช่วยเหลือ",
  btnCelebrate: "🎉 แชร์ความสำเร็จ",
  btnViewQuest: "📋 ดูเควสต์",
  questProposed: "เสนอเอง",
  questReviewOn: (date: string) => `วันรีวิว ${date}`,
  questGoal: "เป้าหมาย",
  questNext: "ก้าวถัดไป",
  questCriteria: "หลักฐานที่ตกลง",
  questFeedback: "ความเห็นล่าสุด",
  rewardNotAgreed: "ยังไม่ได้ตกลงเรื่องเหรียญกับพี่บิ๊กหรือพี่เปา (ไม่บังคับ)",
  noAwardYet: (reason: string) => `ยังไม่มีเหรียญ: ${reason}`,
  resizeTitle: "ปรับเป้า",
  clearDate: "ล้างวันที่ (พิมพ์ - เพื่อล้าง)",
  updated: "อัปเดตแล้ว",
  paused: "พักเควสต์ไว้แล้ว กลับมาทำต่อเมื่อไหร่ก็ได้",
  resumed: "กลับมาทำต่อแล้ว",
  archived: "เก็บเควสต์แล้ว",
  withdrawn: "ถอนการส่งแล้ว แก้ไขแล้วส่งใหม่ได้",
  submitTitle: "ส่งงาน",
  submitPreview: "📤 ตัวอย่างงานที่จะส่ง",
  notSentYet: "ยังไม่ได้ส่ง",
  previewLink: "ลิงก์งาน",
  previewPart: "ส่วนที่คุณทำ",
  previewTeammates: "เพื่อนร่วมทีม",
  previewTeammatesNote: "เพื่อนร่วมทีมจะยืนยันส่วนของตัวเอง",
  previewExpired: "ตัวอย่างนี้หมดอายุแล้ว กดส่งงานใหม่อีกครั้งได้เลย",
  evidence: "ทำอะไรไปแล้ว (หลักฐานตามที่ตกลง)",
  evidenceHint: "สรุปแบบไม่ระบุตัวตนคนที่ทดสอบ ห้ามแนบข้อมูลลูกค้า รหัสผ่าน หรือโทเคน",
  reflection: "สะท้อนคิด",
  artifact: "ลิงก์งาน (ไม่บังคับ, https://)",
  myPart: "ส่วนที่คุณทำ (ถ้าทำเป็นทีม)",
  teammates: "เพื่อนร่วมทีมที่ร่วมทำ (เขาจะยืนยันส่วนของตัวเอง)",
  visibility: "ใครเห็นงานนี้",
  visReviewers: "ทีมรีวิวเท่านั้น",
  visTeam: "ทีมรีวิวและเพื่อนร่วมทีม",
  submittedTitle: "✅ ส่งงานแล้ว",
  submitted: (rev: number) => `ครั้งที่ **${rev}** · ผลรีวิวจะแจ้งใน /inbox`,
  submittedNote: "ระหว่างรอรีวิว ถ้าแก้ไขแล้วส่งใหม่ ครั้งเก่าจะถูกแทนที่",
  appealTitle: "ขออุทธรณ์",
  appealReason: "อยากให้พิจารณาอะไรใหม่",
  appealedTitle: "✅ ส่งอุทธรณ์แล้ว",
  appealed: "ผู้รีวิวคนอื่นจะเป็นคนพิจารณา",
  contributionTitle: "ยืนยันส่วนที่คุณทำ",
  contributionText: "คุณทำส่วนไหน",
  contributionDone: "ยืนยันแล้ว ขอบคุณ",
  contributionDeclined: "แจ้งแล้วว่าคุณไม่ได้มีส่วนในงานนี้",

  // Journal, coworking, help
  progressTitle: "บันทึกความคืบหน้า",
  changed: "อะไรเปลี่ยนไป",
  learned: "ได้เรียนรู้อะไร",
  nextStepShort: "ก้าวถัดไป",
  blocker: "ติดตรงไหน (ไม่บังคับ)",
  progressSavedTitle: "✅ บันทึกแล้ว",
  progressSaved: "🔒 ส่วนตัว เห็นแค่คุณ",
  btnShareTeam: "👥 แชร์ให้ทีมเห็น",
  btnMakePrivate: "🔒 เปลี่ยนเป็นส่วนตัว",
  btnSendBlocker: "🙋 ส่งเรื่องที่ติดไปขอความช่วยเหลือ",
  progressShared: "👥 แชร์ให้เพื่อนร่วมทีมเห็นแล้ว",
  progressPrivate: "🔒 เปลี่ยนเป็นส่วนตัวแล้ว",
  progressMineTitle: "📓 บันทึกของคุณ",
  progressTeamTitle: "📓 บันทึกของทีม",
  progressEditTitle: "✏️ แก้บันทึก",
  /** The list shows the newest few; this says so instead of guessing how many more exist. */
  progressLatest: (n: number) => `${n} บันทึกล่าสุด`,
  progressLegend: "🔒 เห็นแค่คุณ · 👥 ทีมเห็น",
  entryLearned: "ได้เรียนรู้",
  entryNext: "ต่อไป",
  entryBlocker: "ติด",
  /** The ✏️ note button sits under it when the student has a project. */
  progressEmpty: "ยังไม่มีบันทึก",
  progressTeamEmpty: "ยังไม่มีใครในทีมแชร์บันทึก",
  progressPick: "เลือกบันทึกที่จะแก้",
  workStartedTitle: "🔨 เริ่มเซสชันแล้ว",
  workStarted: "ทำในห้องเสียงหรือทำที่ไหนก็ได้ เสร็จแล้วใช้ /work end เพื่อสะท้อนสั้นๆ",
  workEndedTitle: "✅ จบเซสชันแล้ว",
  /** Above the ✏️ note button. */
  workEndedNote: "อยากเก็บสิ่งที่ได้ไว้ เพิ่มโน้ตสั้นๆ ได้ (เห็นแค่คุณ)",
  sharePreview: "👀 ตัวอย่างโพสต์",
  notPostedYet: "ยังไม่ได้โพสต์",
  sharePeerNote: "จะโพสต์เมื่อเพื่อนกดตอบรับเท่านั้น",
  btnPost: "📣 โพสต์",
  sharePosted: "ส่งโพสต์แล้ว จะขึ้นในห้องภายในไม่กี่วินาที",
  shareDeclined: "ไม่โพสต์คำชมนี้แล้ว",
  shareClosed: "คำขอนี้ตอบไปแล้วหรือถูกยกเลิกแล้ว",
  shareAwaitingPeer: "ส่งให้เพื่อนดูก่อนแล้ว จะโพสต์เมื่อเขากดตอบรับเท่านั้น",
  sharePaused: "การแชร์สาธารณะปิดอยู่ตอนนี้ ไม่มีอะไรถูกโพสต์",
  helpTitle: "ขอความช่วยเหลือ",
  helpSummary: "ติดอะไร อยากได้ความช่วยเหลือแบบไหน",
  helpVisibility: "ส่งไปที่ไหน",
  helpCommunity: "ห้อง help ของชุมชน (ทุกคนช่วยได้)",
  // DRAFT (2026-11-30).
  helpMentors: "พี่บิ๊กหรือพี่เปาเท่านั้น",
  helpSentTitle: "✅ ส่งคำขอแล้ว",
  helpSent: (community: boolean) =>
    community
      ? "ส่งไปที่ห้อง help แล้ว เพื่อนในชุมชน พี่บิ๊ก และพี่เปาจะเห็น"
      : "ส่งให้พี่บิ๊กหรือพี่เปาแล้ว จะตอบในห้องกลุ่ม ไม่ใช่ทางแชทส่วนตัว",
  helpMine: "🙋 คำขอความช่วยเหลือของคุณ",
  helpNone: "ไม่มีคำขอที่เปิดอยู่",
  btnNewHelp: "ขอความช่วยเหลือใหม่",
  btnWithdrawHelp: "ปิดคำขอ",
  celebrateTitle: "แชร์ความสำเร็จ",
  celebrateBody: "อยากบอกอะไร (เล่าสิ่งที่เกิดขึ้นจริง)",
  recognizeBody: "เพื่อนช่วยอะไร หรือทำอะไรที่น่าชื่นชม",

  // Inbox
  inboxEmpty: "ไม่มีอะไรใหม่",
  inboxTitle: "📬 กล่องข้อความ",
  /** Requests that need the student's answer, listed above their buttons. */
  inboxAsks: "รอคุณตอบ",
  /** Older notices are shown one line each; this counts the rest. */
  inboxOlder: (n: number) => `และอีก ${n} ข้อความที่อ่านแล้ว`,
  btnInbox: "📬 กล่องข้อความ",
  /** Unread notices beyond what fits on the card (already marked read by opening it). */
  inboxNewMore: (n: number) => `และอีก ${n} ข้อความใหม่`,
  /** Each request kind's own answer buttons, so they read right even far from the request. */
  btnRecYes: "🙌 โพสต์คำชมได้",
  btnRecNo: "ไม่โพสต์",
  btnInviteYes: "👋 รับคำชวนโปรเจกต์",
  btnInviteNo: "ไม่รับคำชวน",
  btnSquadYes: "👥 เข้าสควอด",
  btnSquadNo: "ไม่เข้าสควอด",
  recognitionAsk: (from: string, body: string) =>
    `🙌 ${safe(from, 60)} อยากชื่นชมคุณในห้องสาธารณะ จะให้โพสต์ไหม\n${quoted(body, 300)}`,
  contributionAsk: (owner: string, title: string) =>
    `🤝 ${safe(owner, 60)} ใส่ชื่อคุณในงาน **${safe(title, 80)}**\n-# ยืนยันส่วนที่คุณทำ หรือบอกว่าไม่ได้มีส่วนก็ได้`,
  inviteAsk: (from: string, name: string) => `👋 ${safe(from, 60)} ชวนคุณเข้าโปรเจกต์ **${safe(name, 80)}**`,
  btnConfirmPart: "ยืนยันส่วนของฉัน",
  btnNotMine: "ฉันไม่ได้มีส่วน",
  helpClaimed: "มีคนรับเรื่องแล้ว",
  helpWaiting: "รอคนรับเรื่อง",
  helpClosed: "ปิดคำขอแล้ว",

  // Coins and rewards
  coinsTitle: "🪙 Passioncoin",
  coinsBalance: (balance: number, reserved: number) =>
    `ยอดของคุณ **${balance}** เหรียญ${reserved ? ` · จองแลกของอยู่ ${reserved}` : ""}`,
  coinsRules: "เหรียญไม่ได้วัดความสามารถหรือคุณค่าของคุณ ได้จากงานที่รีวิวผ่านตามกติกาที่ประกาศไว้เท่านั้น",
  coinsOff: "ระบบเหรียญยังไม่เปิดหรือพักอยู่ ยอดเดิมของคุณยังอยู่ครบ",
  coinsEmpty: "ยังไม่มีรายการ",
  coinsRecent: "รายการล่าสุด",
  /** The ledger shows the newest entries; the export has all of them. */
  coinsMore: (n: number) => `และอีก ${n} รายการ ดูครบได้ในไฟล์จาก /data`,
  coinTermsTitle: "ℹ️ กติกาเหรียญ",
  btnCoinTerms: "ℹ️ กติกาเหรียญ",
  btnRewards: "🎁 แลกของ",
  rewardsTitle: "🎁 แลกของ",
  rewardsOff: "ยังแลกของไม่ได้ตอนนี้ เมื่อเปิด จะประกาศกติกาและของที่มีจริงให้ทราบก่อน",
  rewardsPick: "เลือกของที่อยากแลก",
  rewardsSoldOut: "หมด",
  rewardsMore: (n: number) => `และอีก ${n} ชิ้น`,
  rewardsMine: "คำขอของคุณ",
  redeemTermsTitle: "ℹ️ เงื่อนไขการแลก",
  btnRedeemTerms: "ℹ️ เงื่อนไขการแลก",
  rewardsPreviewTitle: "🎁 ยืนยันการแลก",
  rewardsPreview: (name: string, cost: number, balance: number, description?: string | null) =>
    [
      `**${safe(name, 80)}**`,
      ...(description ? [`-# ${safe(description.replace(/\s+/g, " "), 150)}`] : []),
      balance >= cost
        ? `ใช้ **${cost}** เหรียญ · ยอดตอนนี้ ${balance} · หลังแลกเหลือ **${balance - cost}**`
        : `ใช้ **${cost}** เหรียญ · ยอดตอนนี้ ${balance} · ยังขาดอีก **${cost - balance}**`,
      "",
      "🔒 ข้อมูลการจัดส่ง (ถ้ามี) ให้ผู้ปกครองเป็นคนกรอก ตามขั้นตอนที่ทีมประกาศในห้องกลุ่ม",
      "อย่าพิมพ์ที่อยู่ในแชท ทีมจะไม่ขอทาง DM ถ้ามีใครทักมาขอ อย่าให้ แล้วบอกทีมในห้องกลุ่ม",
    ].join("\n"),
  rewardsGone: "ชิ้นนี้หมดแล้ว",
  btnRedeem: "ยืนยันแลก",
  redeemed: "จองแล้ว ทีมจะดำเนินการต่อ",
  redeemedNext: "ดูสถานะได้ที่ /rewards ยกเลิกได้ระหว่างที่ยังไม่เริ่มดำเนินการ",
  btnMyRedemptions: "🎁 ดูคำขอของฉัน",
  redeemDuplicate: "คำขอนี้ส่งไปแล้ว",
  redeemCancelled: "ยกเลิกแล้ว คืนเหรียญเรียบร้อย",
  btnCancelRedeem: "ยกเลิกคำขอ",
  redemptionStatus: {
    reserved: "จองแล้ว",
    processing: "กำลังดำเนินการ",
    completed: "เสร็จแล้ว",
    cancelled: "ยกเลิกแล้ว",
  } as Record<string, string>,

  // Settings and data
  settingsTitle: "⚙️ การตั้งค่า",
  remindersOn: (days: string, hour: number) => `⏰ การเตือน: **เปิด** ทุก${days} เวลา ${hour}:00 น.`,
  remindersOff: "⏰ การเตือน: **ปิด**",
  dmOn: "✉️ แจ้งทาง DM เมื่อมีอัปเดต: **เปิด** (ข้อความสั้นๆ ไม่มีรายละเอียด)",
  dmOff: "✉️ แจ้งทาง DM เมื่อมีอัปเดต: **ปิด**",
  btnRemindersOn: "⏰ ตั้งการเตือน",
  btnRemindersOff: "ปิดการเตือน",
  btnDmOn: "✉️ เปิดแจ้งทาง DM",
  btnDmOff: "ปิดแจ้งทาง DM",
  /**
   * The come-back DM's line in /settings (schema 23, 20261121090000_shift_quest_away): one short DM, only a link to
   * the island, after a stretch away. Shown to students only, while /admin feature away is on. days is the database's
   * away_after_days (left out when unknown). Never asked by DM; the island asks first. DRAFT for the Thai review.
   */
  awayOn: (days: number | null) =>
    `🌱 DM ชวนกลับเกาะ${days ? ` เมื่อห่างเกาะ ${days} วัน` : ""}: **เปิด** (ส่งครั้งเดียวต่อช่วงที่ห่าง)`,
  /** Off, or never chosen: either way no DM goes. DRAFT. */
  awayOff: (days: number | null) => `🌱 DM ชวนกลับเกาะ${days ? ` เมื่อห่างเกาะ ${days} วัน` : ""}: **ปิด**`,
  /** DRAFT. */
  btnAwayOn: "🌱 เปิด DM ชวนกลับเกาะ",
  /** DRAFT. */
  btnAwayOff: "ปิด DM ชวนกลับเกาะ",
  /**
   * The daily fact DM's line in /settings (20261130120000): on by default, off in one tap. hour is the database's
   * daily_hour (left out when unknown). Thai reviewed 2026-11-30.
   */
  dailyOn: (hour: number | null) => `🏝️ สรุปเกาะทาง DM วันละครั้ง${hour !== null ? ` (${hour}:00 น.)` : ""}: **เปิด**`,
  dailyOff: (hour: number | null) => `🏝️ สรุปเกาะทาง DM วันละครั้ง${hour !== null ? ` (${hour}:00 น.)` : ""}: **ปิด**`,
  dailyPaused: "ทีมงานพักสรุปเกาะรายวันไว้ชั่วคราว",
  btnDailyOn: "🏝️ เปิดสรุปเกาะรายวัน",
  btnDailyOff: "ปิดสรุปเกาะรายวัน",
  remindersTitle: "ตั้งการเตือน",
  remindersDays: "วัน",
  remindersHour: "เวลา (เวลาไทย)",
  remindersPaused: "ทีมปิดการเตือนทั้งระบบไว้ชั่วคราว",
  /**
   * 20261118150000: the 18:50 campfire call's role ping is not a
   * reminder, so the switches above do not stop it. Shown only while the call
   * pings (shift_quest_call_pings). The server setting is named as
   * Thai-language Discord shows it, English in parentheses; the source of
   * the Thai labels is in CALL.mute's comment (callCopy.ts). Thai reviewed
   * (Gemini, Codex, Claude), 2026-11-18.
   */
  callPing:
    "🔥 ไม่อยากได้รับแจ้งเตือนเรียกรวมกองไฟ (18:50): ปุ่มการเตือนตรงนี้ปิดไม่ได้ ให้กดชื่อเซิร์ฟเวอร์ เข้า **ตั้งค่าการแจ้งเตือน** (Notification Settings) แล้วเปิด **ระงับทุกตำแหน่ง @mentions** (Suppress All Role @mentions) ซึ่งจะปิดการแท็กบทบาททั้งเซิร์ฟเวอร์",
  dataTitle: "🔒 ข้อมูลของคุณ",
  dataBody:
    "**เราเก็บเฉพาะสิ่งที่คุณบันทึกในบอทนี้**\nไม่เก็บข้อความแชท เสียง หรือหน้าจอ\nกองไฟบนเกาะเก็บแค่ว่าใครอยู่ในห้องกองไฟตอนนี้ และลบทันทีเมื่อออก\nตอนแขกแวะมาที่กองไฟ ระบบจะเก็บว่าทีมไหนมีคนนั่งช่วงพักนั้นและผลลุ้นของทีม แล้วลบในวันถัดไป ไม่เก็บว่าใครในทีมนั่งหรือนั่งตอนไหน (ถ้าทีมมีคุณคนเดียว ข้อมูลของทีมก็คือของคุณ) ลุคที่ทีมได้จะเป็นของขวัญของทีม เก็บไว้พร้อมวันที่ได้\nเวลาที่อยู่ในห้องเสียงกับเพื่อน เก็บเป็นยอดนาทีต่อวันของคุณเท่านั้น ไม่เก็บว่าอยู่ห้องไหน อยู่กับใคร หรือพูดอะไร\nในรอบ SHIFT บอทบันทึกการเข้าห้องเสียง (เวลา ไมค์ กล้อง แชร์จอ) ตามนโยบายที่ประกาศไว้",
  /**
   * /data: the come-back DM's choice and the island's return card (schema 23). The answers are read by admins
   * without names, never by mentors, nobody replies, the short lines go after 90 days, and only an audited admin
   * action shows who wrote a line, for a safeguarding concern. Conditional, so it reads true before the feature is
   * on. DRAFT for the Thai review.
   */
  dataAway:
    "🌱 **DM ชวนกลับเกาะ** เก็บว่าคุณเลือกรับหรือไม่ และเลือกเมื่อไร\n**การ์ด “ช่วยเราปรับเกาะหน่อย”** ถ้าคุณตอบ ทีมแอดมินเห็นเหตุผลและข้อความสั้นๆ แบบไม่มีชื่อ พี่เลี้ยงไม่เห็น ไม่มีใครตอบกลับ ข้อความสั้นถูกลบหลัง 90 วัน ถ้ามีเรื่องความปลอดภัยของใครสักคน แอดมินเปิดดูได้ว่าใครเขียน และระบบบันทึกทุกครั้ง",
  dataRights: "ส่งออกได้ทันที ขอแก้ไขหรือลบได้ ทีมจะดำเนินการตามนโยบายที่ประกาศไว้",
  btnExport: "📦 ส่งออกข้อมูลของฉัน",
  btnCorrection: "✏️ ขอแก้ไขข้อมูล",
  btnErasure: "🗑️ ขอลบข้อมูล",
  exportReady: "📦 ไฟล์ข้อมูลของคุณ",
  correctionTitle: "ขอแก้ไขข้อมูล",
  correctionNote: "อยากแก้อะไร",
  erasureTitle: "⚠️ ขอลบข้อมูลใช่ไหม",
  erasureConfirm: "ทีมจะลบบันทึกและข้อความของคุณ และตัดการเชื่อมกับบัญชี Discord",
  erasureKept: "ยอดเหรียญที่ผูกกับรหัสไม่ระบุตัวตนจะคงไว้เพื่อให้บัญชีรวมถูกต้อง",
  btnConfirmErasure: "ยืนยันขอลบ",
  requestSent: "ส่งคำขอแล้ว ทีมจะติดต่อกลับผ่าน /inbox",

  // Reminders and nudges (DM: broadcast only, never a conversation). Each is one small card.
  // Each DM carries the island's link button (outbox.ts): the island is where the work is. DRAFT for the Thai review.
  dmNudgeTitle: "🔔 มีอัปเดตใหม่บนเกาะ",
  dmNudge: "เปิดเกาะดูได้เลย",
  dmReminderTitle: "⏰ ถึงเวลาที่คุณตั้งไว้แล้ว",
  dmReminder: (open: number) =>
    `${open ? `มีเควสต์เปิดอยู่ **${open}** อัน\n` : ""}เปิดเกาะแล้วเริ่มจากการ์ดด้านล่างได้เลย`,
  dmReminderOff: "ปิดการเตือนได้ที่ /settings",
  // DRAFT (2026-11-30): P'Seed is the bot's name in the server; saying it is a bot keeps the safeguarding signal.
  dmNoReplies: "P'Seed เป็นบอท ไม่อ่านและไม่ตอบข้อความส่วนตัว",

  // /admin island, /admin award and the shop gates (schema 9, 20261111095000). DRAFT copy.
  adminNeedsPlayer: "ฐานข้อมูลยังไม่มีส่วนนี้ (ต้องใช้ schema 9) ให้ทีมเทคนิคอัปเดตฐานข้อมูลก่อน",
  adminIslandPlot: "ใส่ plot (เลขแปลงของทีม) ด้วย สำหรับ digest-hide และ digest-show",
  adminIslandUser: "ใส่ user (นักเรียน) ด้วย สำหรับ consent-reset",
  adminConsentReset: (user: string) =>
    `เปิดให้ <@${user}> ขอความยินยอมใหม่แล้ว คำตอบเดิมของผู้ปกครองยังอยู่ในบันทึกการตรวจสอบ ใช้หลังคุยกับครอบครัวแล้วเท่านั้น`,
  adminIslandTitle: "🏝️ ความยินยอมและข่าวเกาะ",
  adminConsentLine: (on: boolean, age: number) =>
    `${on ? "✅" : "⚪"} ต้องมีความยินยอมผู้ปกครอง: **${on ? "เปิด" : "ปิด"}** · ยืนยันอายุเองได้ตั้งแต่ ${age} ปี`,
  adminConsentCounts: (granted: number, waiting: number, none: number) =>
    `ยินยอมแล้ว **${granted}** · รอผู้ปกครอง ${waiting} · ยังไม่มี ${none}`,
  adminConsentOffWarn:
    "ความยินยอมปิดอยู่: ทุกคนนับว่ายินยอมแล้ว ชื่อทีม คำชมในห้อง และการแลกของขึ้นได้โดยไม่มีผู้ปกครองยินยอม ใช้เฉพาะตอนทดสอบ (ข่าวเกาะ AI ยังต้องมีการยินยอมเรื่อง AI ของทุกคนเสมอ)",
  /** 'news' (schema 19): the AI lines go into the nightly island news card. */
  adminDigestLine: (on: boolean, channel: string | null) =>
    `${on ? "✅" : "⚪"} ข่าวเกาะ AI: **${on ? "เปิด" : "ปิด"}** · โพสต์วันละครั้งที่${
      channel === "news"
        ? "ห้องข่าวเกาะ (รวมในข่าวเกาะ 2 ทุ่ม)"
        : channel === "live"
          ? "ห้องเกาะสด"
          : channel === "celebrate"
            ? "ห้องโพสต์ความสำเร็จ"
            : "ห้องที่ยังไม่ตั้ง (/admin channel kind:live)"
    }`,
  /** The nightly island news card (schema 19): on while a news channel is set. */
  adminNewsLine: (set: boolean) =>
    set ? "✅ ข่าวเกาะคืนนี้: โพสต์ทุกคืนราว 2 ทุ่มในห้องข่าวเกาะ" : "⚪ ข่าวเกาะคืนนี้: ยังไม่ตั้งห้อง (/admin channel kind:news)",
  /** How many teams have an AI summary stored for today. 0 while the AI news is off or no team has agreed to AI summaries; 0 with both on points at the website's job or its key. */
  adminDigestToday: (n: number) => `🤖 สรุปจาก AI วันนี้: ${n} ทีม`,
  adminDigestLast: (day: string | null) => `โพสต์ล่าสุด: ${day ?? "ยังไม่เคย"}`,
  adminDigestHidden: (teams: string) => `ซ่อนสรุปอยู่: ${teams || "ไม่มี"}`,
  adminIslandFine:
    "ตัวเลขรวมเท่านั้น ไม่ระบุตัวบุคคล · สรุป AI มีเฉพาะทีมที่ทุกคนเลือกโชว์ชื่อและยินยอมเรื่อง AI · ซ่อนสรุปของทีม: /admin island digest-hide plot",
  adminAwardModal: (label: string) => `รางวัล: ${label}`,
  adminAwardReason: "ทำอะไรถึงได้รางวัลนี้ (นักเรียนเห็น)",
  adminAwardReasonHint: "บันทึกถาวร ห้ามใส่ชื่อหรือข้อมูลส่วนตัว เล่าสิ่งที่เขาทำได้จริงแบบเจาะจง",
  adminAwarded: (user: string, amount: number, balance: number) =>
    `<@${user}> ได้ **${amount}** Passioncoin · ยอดใหม่ ${balance} · นักเรียนได้รับแจ้งเหตุผลใน /inbox`,
  adminAwardDuplicate: "บันทึกไปแล้ว",
  catalogGates: (minStage: number, community: boolean) =>
    `${minStage > 0 ? ` · ต้นไม้ขั้น ${minStage} ขึ้นไป` : ""}${community ? " · ต้องผ่านเควสต์ชุมชน" : ""}`,

  // /rewards: why an item cannot be redeemed yet (shift_quest_catalog_list, schema 9). DRAFT copy.
  rewardsLock: {
    consent: "แลกได้เมื่อผู้ปกครองยินยอม หรือยืนยันอายุเองบนเว็บเกาะ",
    stage: (stage: number) => `แลกได้เมื่อต้นไม้ของทีมถึงขั้น ${stage}`,
    community: "แลกได้หลังผ่านเควสต์ชุมชนอย่างน้อยหนึ่งเควสต์",
  },
  rewardsLocked: "🔒 ยังแลกไม่ได้",
};

export const DAY_NAMES = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];

const ERRORS: Record<string, string> = {
  not_started: T.notStarted,
  not_authorized: T.staffOnly,
  // A role the function does not serve (20261121090000: the come-back DM is for students only). DRAFT.
  not_allowed: "บัญชีนี้ทำรายการนี้ไม่ได้",
  bad_input: "ข้อมูลไม่ถูกต้อง ลองใหม่อีกครั้ง",
  // Website project invitations use the same refusal vocabulary as the web gate.
  invalid_input: "ข้อมูลไม่ถูกต้อง ลองใหม่อีกครั้ง",
  not_eligible: "การชวนเข้าทีมบนเกาะเปิดให้เฉพาะนักเรียนที่มีสิทธิ์เข้าร่วม",
  // The admin self-reset (20261115120000) is web-only; the bot never calls it, but every code needs words.
  reset_blocked: "รีเซ็ตไม่ได้ เพราะมีเควสต์ที่ได้เหรียญไปแล้ว หรือมีเพื่อนต่อเควสต์จากเควสต์ของคุณ ยังไม่ได้ลบอะไร",
  // Photo evidence (20261115130000) is website-only; the bot never adds photos, but every code needs words.
  too_many_photos: "แนบรูปได้ไม่เกิน 3 รูปต่อการส่งหนึ่งครั้ง",
  // The peer check (20261115140000) is website-only too.
  already_checked: "คุณเช็กงานนี้ไปแล้ว ขอบคุณที่ช่วยเพื่อน",
  peer_limit: "วันนี้เช็กงานเพื่อนครบ 10 งานแล้ว พรุ่งนี้มาช่วยต่อได้",
  // The share draft (20261118100000) is website-only too.
  share_limit: "ร่างโพสต์ฉลองหรือขอบคุณครบ 5 ครั้งใน 24 ชั่วโมงที่ผ่านมาแล้ว โพสต์นี้ยังไม่ได้ส่ง ลองใหม่ได้เมื่อร่างแรกพ้น 24 ชั่วโมง",
  // A reviewer claiming their own team's help request (20261118100000), from the bot or the website.
  help_conflict: "รับเรื่องนี้ไม่ได้ เพราะเป็นคำขอของคุณหรือทีมตัวเอง ให้พี่เลี้ยงคนอื่นช่วยดูแทน",
  // The campfire writers (20261111093000) refuse an ID that is not a Discord snowflake. Only the bot calls them.
  invalid: "ข้อมูลไม่ถูกต้อง ลองใหม่อีกครั้ง",
  bad_route: "เลือกเส้นทางจากตัวเลือกที่มี",
  missing_text: "ยังขาดข้อความที่จำเป็น",
  text_too_long: "ข้อความยาวเกินไป ลองตัดให้สั้นลง",
  bad_url: "ลิงก์ต้องขึ้นต้นด้วย https://",
  not_found: "ไม่พบรายการนี้ หรือคุณไม่มีสิทธิ์ดู",
  stale_version: "มีการเปลี่ยนแปลงระหว่างนี้ เปิดใหม่อีกครั้งแล้วลองอีกที",
  stale_revision: "งานชิ้นนี้ถูกแก้ ถอน หรือรีวิวไปแล้ว เปิดคิวใหม่แล้วดูฉบับล่าสุด",
  bad_state: "ทำแบบนี้กับเควสต์ในสถานะนี้ไม่ได้",
  date_in_past: "วันที่ต้องเป็นวันนี้หรือหลังจากนี้",
  bad_date: "ใส่วันที่แบบ 2026-12-01",
  not_repeatable: T.alreadyTaken,
  template_unavailable: "เควสต์นี้ปิดไปแล้ว",
  no_project: "ต้องมีโปรเจกต์ปัจจุบันก่อน สร้างหรือเลือกได้ที่ /project",
  // Side quests (web board): the bot never offers them, but shift_quest_choose's gate can still refuse.
  quest_locked: "เควสต์นี้ยังล็อกอยู่ ดูบนเว็บเกาะว่าต้องผ่านเควสต์ไหนก่อน",
  quest_done: "โปรเจกต์นี้ผ่านเควสต์นี้แล้ว เลือกเควสต์อื่นได้เลย",
  quest_appealed: "เควสต์นี้มีอุทธรณ์รอผลอยู่ ส่งใหม่ได้หลังรู้ผล",
  not_project_member: "คุณไม่ได้อยู่ในโปรเจกต์นี้",
  invitee_not_started: "คนนี้ยังไม่ได้เริ่มใช้บอท ให้เขาใช้ /start ก่อน",
  already_member: "คนนี้อยู่ในโปรเจกต์หรือได้รับคำชวนแล้ว",
  no_invite: "ไม่มีคำชวนที่รออยู่",
  contributor_not_teammate: "ใส่ได้เฉพาะเพื่อนร่วมทีมในโปรเจกต์นี้ที่เริ่มใช้บอทแล้ว",
  reason_required: "ขอเหตุผลสั้นๆ ว่าทำไมข้อนี้ไม่เกี่ยว",
  continuation_required: "ถ้างานอยู่ในบัญชีของพี่เลี้ยง บอกด้วยว่าจะทำต่อเองได้ยังไง",
  session_open: "มีเซสชันเปิดอยู่แล้ว จบด้วย /work end ก่อน",
  no_session: "ไม่มีเซสชันที่เปิดอยู่",
  sharing_paused: T.sharePaused,
  feedback_required: "ขอข้อความบอกนักเรียนว่าควรทำอะไรต่อ",
  conflict_of_interest: "คุณรีวิวงานนี้ไม่ได้ เพราะเป็นงานของคุณเอง ของทีมคุณ หรือคุณมีส่วนร่วม",
  appeal_needs_other_reviewer: "อุทธรณ์นี้ต้องให้ผู้รีวิวคนอื่นพิจารณา",
  rule_not_found: "ไม่พบกติกาเหรียญนี้",
  redemption_paused: T.rewardsOff,
  item_unavailable: "ของชิ้นนี้ไม่มีให้แลกแล้ว",
  out_of_stock: "ของหมดพอดี ยังไม่ได้หักเหรียญ",
  insufficient_balance: "เหรียญยังไม่พอ ยังไม่ได้หักเหรียญ",
  bad_amount: "จำนวนไม่ถูกต้อง",
  config_incomplete: "ยังเปิดไม่ได้ ตั้งค่ายังไม่ครบ",
  last_admin: "ต้องมีแอดมินอย่างน้อยหนึ่งคน",
  admin_exists: "มีแอดมินแล้ว",
  reminder_time_required: "เลือกวันและเวลาก่อน",
  appeal_used: "งานฉบับนี้อุทธรณ์ไปแล้ว ปรับแล้วส่งฉบับใหม่ หรือเริ่มเควสต์ต่อยอดได้",
  price_changed: "ราคาเปลี่ยนระหว่างนี้ ยังไม่ได้หักเหรียญ เปิด /rewards ใหม่แล้วดูราคาล่าสุด",
  busy: "มีคนทำรายการเดียวกันพร้อมกันพอดี ลองกดอีกครั้งได้เลย",
  // Caps on help requests and proposed quests (20261111091000), shared with the website.
  too_many_open: "ตอนนี้มีเรื่องที่รอคำตอบอยู่หลายเรื่องแล้ว รอให้เรื่องเดิมได้คำตอบก่อน แล้วค่อยส่งเรื่องใหม่",
  // Island and seasons
  milestone_done: "โปรเจกต์นี้ผ่านขั้นนี้ไปแล้ว เลือกขั้นอื่นได้เลย",
  // Also raised by shift_quest_choose and shift_quest_appeal, where the open quest may be the caller's own.
  milestone_open:
    "โปรเจกต์นี้มีงานของขั้นนี้เปิดอยู่แล้ว (มีได้ทีละหนึ่งงานต่อขั้น) ดูใน /island ว่าใครถืองานนี้อยู่ แล้วทำต่อหรือช่วยกันในงานนั้นได้เลย",
  milestone_appealed: "ขั้นนี้มีอุทธรณ์รอผลอยู่ ส่งใหม่ได้หลังรู้ผล ระหว่างนี้งานเดิมยังอยู่ครบ",
  awards_paused: "ระบบเหรียญปิดอยู่ตอนนี้ ชื่นชมแบบไม่มีเหรียญ (0) ได้",
  bad_dates:
    "วันที่ของซีซันไม่ถูกต้อง: ซีซันใหม่ต้องมีวันเริ่ม วันจบ และ Demo Day ครบ วันจบต้องไม่ก่อนวันเริ่ม และ Demo Day ต้องอยู่ในช่วงซีซัน",
  unlock_has_grants:
    "มีคนได้ของปลดล็อกนี้ไปแล้ว จึงแก้ได้แค่ให้ง่ายขึ้น (ลดจำนวนขั้นหรือเลื่อนวันออกไป) และเปลี่ยนกติกาเหรียญไม่ได้ ถ้าอยากได้ของแบบใหม่ ตั้งเป็นของปลดล็อกอีกชิ้น",
  recognition_cap:
    "ยังไม่ได้บันทึกอะไร: คำชมแบบเซอร์ไพรส์ (ไม่ใส่หมวด) ของคนนี้ในซีซันนี้ครบเพดานที่ตั้งไว้แล้ว หรือเหรียญจากคำชมทั้งหมดในซีซันนี้จะเกิน 200 รางวัลตามหมวดไม่นับในเพดานจำนวนครั้ง ถ้าติดที่เหรียญ ลองลดเหรียญลง ปรับเพดานคำชมเซอร์ไพรส์ได้ที่ /admin season surprise_cap",
  not_squad_member: "คุณไม่ได้อยู่ในสควอดนี้",
  squad_full: "สควอดนี้ครบ 4 คนแล้ว (นับคำชวนที่ยังไม่หมดอายุด้วย)",
  squad_limit: "คุณมีสควอดที่ยังไม่จบอยู่แล้ว ออกจากสควอดนั้นหรือรอให้จบก่อน",
  squad_closed: "สควอดนี้จบรอบไปแล้ว",
  staff_no_squad: "สควอดเป็นของนักเรียนเท่านั้น ทีมพี่เลี้ยงตั้ง เข้าร่วม หรือถูกชวนเข้าสควอดไม่ได้",
  squads_off: "สควอดยังไม่เปิดให้ใช้ตอนนี้ ระหว่างนี้ลงมือกับโปรเจกต์ของคุณบน /island ได้ตามปกติ",
  // The player round (20261111095000): the shop gates, staff awards and island consent.
  stage_required: "ต้นไม้ของทีมยังไม่ถึงขั้นที่ของชิ้นนี้ต้องการ ทำเควสต์หลักต่อแล้วกลับมาแลกได้ ยังไม่ได้หักเหรียญ",
  community_required:
    "ของชิ้นนี้แลกได้หลังผ่านเควสต์ชุมชนอย่างน้อยหนึ่งเควสต์ (ช่วยผู้สร้างคนอื่น หรือทำให้ชุมชนดีขึ้น) ยังไม่ได้หักเหรียญ",
  cap_reached: "คนนี้ได้รางวัลนี้ครบจำนวนครั้งสูงสุดแล้ว ยังไม่ได้ให้เหรียญ",
  consent_required:
    "ยังทำไม่ได้จนกว่าผู้ปกครองจะยินยอม หรือยืนยันอายุเองบนเว็บเกาะ ไม่มีอะไรถูกโพสต์หรือหักเหรียญ ระหว่างนี้เล่นบนเกาะได้ตามปกติ",
  consent_too_young: "ยืนยันอายุเองได้เมื่ออายุถึงเกณฑ์ ถ้ายังไม่ถึง ส่งลิงก์ให้ผู้ปกครองกดยินยอมแทนได้",
  consent_rate_limited: "ขอลิงก์สำหรับผู้ปกครองครบ 3 ครั้งใน 24 ชั่วโมงแล้ว ลิงก์ล่าสุดยังใช้ได้ หรือลองขอใหม่พรุ่งนี้",
  consent_not_needed: "ได้รับความยินยอมเรียบร้อยแล้ว ไม่ต้องขอลิงก์ใหม่",
  consent_link_dead: "ลิงก์นี้ใช้ไม่ได้แล้ว อาจหมดอายุ มีลิงก์ใหม่มาแทน หรือตอบไปแล้ว",
  consent_parent_said_no:
    "ผู้ปกครองตอบว่ายังไม่ยินยอม เราเคารพคำตอบนั้น ถ้าคุยกันที่บ้านแล้วอยากเริ่มใหม่ ส่งเรื่องถึงพี่เลี้ยงผ่านปุ่มขอความช่วยเหลือ ทีมงานจะเปิดให้ขอใหม่ ระหว่างนี้เล่นบนเกาะได้ตามปกติ",
  // Seeds, gifts and tree looks (20261114120000).
  seed_unknown: "เลือกเมล็ดหนึ่งแบบจากสี่แบบก่อน",
  seed_planted: "ทีมเลือกเมล็ดไปแล้ว เปลี่ยนเมล็ดไม่ได้ แต่เปลี่ยนลุคต้นไม้ได้",
  gift_gone: "ของขวัญชิ้นนี้ถูกเลือกไปแล้ว ดูลุคที่ทีมมีได้ในลุคของต้นไม้",
  item_not_offered: "ลุคนี้ไม่อยู่ในสามแบบที่เลือกได้ เลือกจากสามแบบที่เห็นอีกครั้ง",
  item_not_owned: "ทีมยังไม่มีลุคนี้ ลุคใหม่มาจากของขวัญ",
  help_consent:
    "ห้องช่วยเหลือของชุมชนเปิดเมื่อผู้ปกครองยินยอมแล้ว หรือยืนยันอายุเองแล้ว ระหว่างนี้เลือกส่งถึงพี่บิ๊กหรือพี่เปาได้เลย ยังไม่มีอะไรถูกโพสต์",
  // Build on your plot (20261130110000), website only. Same words as lib/supabase/shift-quests/errors.ts. Thai reviewed 2026-11-30.
  build_closed: "ซีซันนี้ปิดแล้ว ยังวางของใหม่ไม่ได้ ของที่สร้างไว้ยังอยู่ครบ",
  no_pieces: "ยังไม่มีชิ้นส่วนรอวาง เขียนบันทึกวันนี้ก่อน แล้วกลับมาสร้าง",
  piece_maxed: "ชิ้นนี้เต็มระดับแล้ว ลองเลือกชิ้นอื่น",
  plot_full: "ทั้ง 6 จุดบนแปลงมีของแล้ว ยังต่อเติมของที่มีให้ใหญ่ขึ้นได้",
  nothing_to_undo: "ไม่มีชิ้นให้เก็บคืน เก็บคืนได้เฉพาะชิ้นล่าสุดที่คุณวางวันนี้",
  // The peer update round (20261130140000), website only. Same words as lib/supabase/shift-quests/errors.ts. DRAFT.
  round_closed: "วงนี้ปิดจองแล้ว ดูรอบที่ยังเปิดอยู่บนเกาะได้เลย",
};

export function errorText(code: string): string {
  return ERRORS[code] ?? T.generic;
}

/** False for a code with no Thai words yet: the error reply then shows the code itself. */
export function hasErrorText(code: string): boolean {
  return Object.hasOwn(ERRORS, code);
}

/** Blocker keys from shift_quest__blockers(), for admins. */
export const BLOCKER: Record<string, string> = {
  reward_terms: "ยังไม่ได้ประกาศกติกาเหรียญ (/admin terms reward_terms)",
  reward_rule: "ยังไม่มีกติกาเหรียญที่เผยแพร่ (/admin rule)",
  awards_enabled: "ต้องเปิดการให้เหรียญก่อน",
  redemption_terms: "ยังไม่มีเงื่อนไขการแลก (/admin terms redemption_terms)",
  fulfillment_process: "ยังไม่มีขั้นตอนจัดส่งที่ผู้ปกครองเป็นคนกรอกข้อมูล (/admin terms fulfillment_process)",
  fulfillment_owner: "ยังไม่ได้ระบุผู้รับผิดชอบจัดส่ง (/admin terms fulfillment_owner)",
  fulfillment_role: "ยังไม่มีใครมีบทบาท fulfillment (/admin role)",
  catalog_item: "ยังไม่มีของที่เปิดให้แลกและมีสต็อก (/admin catalog)",
  celebrate_channel: "ยังไม่ได้ตั้งห้องสำหรับโพสต์ (/admin channel celebrate)",
};

// ---------------------------------------------------------------------------
// Outbox (channel posts and DMs) and inbox (private notices)
// ---------------------------------------------------------------------------

/**
 * A queued delivery's words, laid out as one card by outboxView() in ./outbox:
 * a heading, the facts, then fine print (where to act, privacy notes).
 */
export interface OutboxRender {
  /** The card's heading: one emoji, no markdown. */
  title: string;
  /** What happened: short markdown lines. Student text has gone through safe(). */
  body: string;
  /** Small grey fine print, one line each; may be empty. */
  note: string;
  mentionUserIds: string[];
  /** Roles the post may ping (staff review posts only, 20261130120000). Absent: none. */
  mentionRoleIds?: string[];
}

const mention = (id: string | null | undefined) => (id ? `<@${id}>` : "ใครบางคน");

/**
 * Student text in a public post or the weekly island post: safe() (which
 * already allows no masked links), plus no headings, so nobody can shout over
 * the card. A plain https:// address still shows as itself.
 */
export function safePost(text: string | null | undefined, max = 300): string {
  return escapeHeading(safe(text, max));
}

/** Student text on lines of its own, as a quote, so it reads as their words. */
function quoted(text: string | null | undefined, max: number): string {
  const said = safePost(text, max);
  return said ? said.split("\n").map((line) => `> ${line}`).join("\n") : "";
}

/** ▰▰▰▱▱ for 3 of 5; at most 10 marks, so a big target still fits one line. Full only once reached. */
export function meter(count: number, target: number): string {
  const width = Math.max(1, Math.min(target, 10));
  const done = count >= target ? width : Math.max(0, Math.min(width - 1, Math.floor((count / target) * width)));
  return `${"▰".repeat(done)}${"▱".repeat(width - done)}`;
}

/**
 * The celebrate channel's post when a mentor's approval grows a team's tree
 * (kind tree_grew, schema 16). bot/src/quests/outbox.ts lays it out and
 * escapes the team's name and the quest's title before they reach these.
 * Never a mentor's words, never a student's name.
 */
export const TREE_GREW = {
  title: "🎉 ต้นไม้โตอีกขั้น",
  /** A team that has not shown its name on the island: a playful handle, never a bare number. */
  mystery: "ทีมปริศนา",
  /** "**ร้านขนม** · แปลง #4", or "**ทีมปริศนา** · แปลง #4". */
  team: (name: string | null, slot: number | null) => `**${name ?? TREE_GREW.mystery}**${slot ? ` · แปลง #${slot}` : ""}`,
  /** "ผ่านเควสต์หลักที่ 3 **ได้พันธมิตรคนแรก** แล้ว"; with neither a number nor a title, "ผ่านเควสต์หลักแล้ว" (no space before แล้ว). */
  quest: (milestone: number | null, title: string | null) =>
    `ผ่านเควสต์หลัก${milestone ? `ที่ ${milestone}` : ""}${title ? ` **${title}**` : ""}${milestone || title ? " " : ""}แล้ว`,
  cheer: "ยินดีด้วย! ต้นไม้โตขึ้นจากงานที่ทีมลงมือทำจริง",
  /** Fine print under a mystery team's post: an invitation, never pressure. "" leaves it out. */
  showName: "อยากให้ชื่อทีมขึ้นแทนทีมปริศนาไหม ถ้าทุกคนในทีมเปิดโชว์ชื่อบนเกาะ ชื่อทีมจะขึ้นเอง ไม่บังคับ",
  /** One emoji per stage, 0 to 7 (the names are STAGE_NAMES in ./island/copy). */
  stageEmoji: ["🟫", "🌱", "🌱", "🌿", "🌳", "🌳", "🍎", "🌸"],
};

/**
 * The come-back DM (kind 'away', schema 23, 20261121090000_shift_quest_away),
 * sent after a stretch away from the island. On by default since schema 24
 * (20261126100000_shift_quest_nudges_on); off in /settings or on the island.
 * It names the student's own next quest when the bot can read their board at
 * send time (outbox.ts awayParams): the open quest to carry on, or the first
 * main quest to start. Safeguarding section 4: broadcast only, so it asks
 * nothing (no question mark, no question word), and it carries no guilt
 * (never ยังไม่ได้, พลาด, หายไป, เมื่อวาน, สตรีค or ติดต่อกัน, never a day
 * count). Its only button is the island's link. DRAFT for the three-model
 * Thai review.
 */
export const AWAY_DM = {
  title: "🌱 ก้าวต่อไปรออยู่บนเกาะแล้ว",
  /** When the board could not be read: the island's first card names the step. */
  body: "เปิดเกาะได้เลย การ์ดด้านล่างจะบอกว่าทำอะไรต่อ",
  /** An open quest of theirs (active, paused, or a mentor asked for more). */
  carryOn: (title: string) => `ทำต่อได้เลย: **${title}**`,
  /** Nothing open: the first main quest they can start. */
  begin: (title: string) => `เริ่มได้เลย: **${title}**`,
  /** Why it came and how to stop it (plain text in a DM: commands there cannot run). */
  /** DRAFT (2026-11-30): in P'Seed's voice. */
  why: "P'Seed ส่งข้อความชวนกลับแบบนี้เมื่อห่างเกาะไปสักพัก ปิดได้ในตั้งค่าบนเกาะ หรือพิมพ์ /settings ในเซิร์ฟเวอร์",
};

/**
 * The daily fact DM (kind 'daily', 20261130120000_shift_quest_social;
 * founder decision 2026-11-29 "A"): sent at 19:00 to a student who has not
 * been on the island that day, on by default, off on the island or in
 * /settings. Island facts only: the lanterns (or how many students were on
 * the island today), a gift waiting at the team's tree, teammates who wrote
 * today. Safeguarding section 4: it asks nothing (no question mark, no
 * question word), names nobody, carries no guilt (never ยังไม่ได้, พลาด,
 * หายไป, เมื่อวาน, สตรีค or ติดต่อกัน, never the student's own day count). Its
 * only button is the island's link. Thai reviewed 2026-11-30: the daily
 * action is บันทึกวันนี้, as on the island.
 */
export const DAILY_DM = {
  /** DRAFT (2026-11-30): P'Seed, the island's host, sends the day's summary (its portrait sits beside the lines). */
  title: "🌱 P'Seed สรุปเกาะวันนี้",
  lanterns: (lit: number, target: number) => `🏮 โคมที่ลานสว่างแล้ว **${lit}** จาก ${target} ดวง`,
  active: (n: number) => `👣 วันนี้มีเพื่อนแวะเกาะแล้ว **${n}** คน`,
  /** No one yet today: still a fact, never a nudge about the reader. */
  quiet: "🌅 เกาะเปิดรออยู่ วันนี้ยังเงียบๆ",
  gift: "🎁 มีของขวัญรออยู่ที่ต้นไม้ของทีม",
  team: (n: number) => `✍️ เพื่อนร่วมทีมเขียนบันทึกวันนี้แล้ว **${n}** คน`,
  /** 20261130140000: tonight's update round, while it is still bookable. A fact, never a question. DRAFT. */
  /**
   * 20261130150000: the team's minutes together in Discord voice the day before (the longest any teammate spent with
   * someone in voice). Only when at least 1: a fact about time together, never about who was not there. DRAFT.
   */
  together: (minutes: number) => `🎧 เมื่อวานทีมคุณคุยงานกันใน Discord **${minutes}** นาที`,
  round: (at: string) => `🔥 คืนนี้ ${at} มีวงเล่าความคืบหน้าที่กองไฟ จองที่นั่งบนเกาะได้ถึง ${at}`,
  /** Why it came and how to stop it (plain text in a DM: commands there cannot run). */
  /** DRAFT (2026-11-30). */
  why: "P'Seed ส่งสรุปเกาะวันละครั้ง ปิดได้ในตั้งค่าบนเกาะ หรือพิมพ์ /settings ในเซิร์ฟเวอร์",
};

/**
 * The peer update round (updateRound.ts, 20261130140000): one message a night
 * in the news channel, in the voice of P'Seed (PassionSeed's pixel mascot, the
 * round's host, the same character as Career Radar's guide). Sent 5 minutes before the round with a mention of each student who
 * booked (the one ping; edits never ping), edited into the round at its time
 * (the speaking order and the 3 things each person says out loud), then into
 * a short close. Statements only: no question to anyone, no guilt, no streak,
 * no count of who did not come, no promise of a night that may not happen.
 * Peers talk to peers; no mentor is promised. `at` is the round's time as a
 * Discord timestamp (unix seconds). DRAFT for the three-model Thai review.
 */
export const UPDATE_ROUND = {
  pingTitle: "🌱 อีก 5 นาที วงเล่าความคืบหน้าเริ่มที่กองไฟ",
  ping: (at: number) => `ที่นั่งของคุณรออยู่ เริ่ม <t:${at}:t>\nเข้าห้องเสียงกองไฟได้เลย P'Seed จะบอกลำดับให้ตอนเริ่ม`,
  roundTitle: "🔥 วงเล่าความคืบหน้าเริ่มแล้ว",
  orderHeading: "ลำดับคนเล่า",
  /** One line per speaker; the mention shows the server display name. */
  orderLine: (n: number, mention: string) => `${n}. ${mention}`,
  prompts: "แต่ละคนเล่าให้เพื่อนฟัง 3 อย่าง\n1. ทำอะไรไปแล้ว\n2. จะทำอะไรต่อ\n3. ติดตรงไหน",
  rhythm: "คนละ 2 ถึง 3 นาที เพื่อนฟังจนจบแล้วค่อยถามหรือช่วยกันคิด มาช้าก็เข้ามาเล่าต่อท้ายได้",
  doneTitle: "🌙 วงเล่าความคืบหน้าคืนนี้จบแล้ว",
  done: "ขอบคุณที่มาเล่าให้เพื่อนฟัง",
  /** The fine print: how to get a seat, and that the room is the shared one. */
  fine: "จองที่นั่งได้บนเกาะ · คุยกันในห้องเสียงกองไฟที่ทุกคนเข้าได้",
  /** The issue line: also how a restarted bot finds its own message of the night. */
  dayLine: (day: string) => `🌱 วงเล่าความคืบหน้า · ${day}`,
};

/**
 * P'Seed's encounter (20261130160000_shift_quest_encounter): free, earned by 30 minutes together in voice (at most 2 a
 * Bangkok day), it gives the team one tree look. A fact and an invitation only: never a loss, a streak, a countdown or
 * "don't miss out". DRAFT: every line waits for the three-model Thai review (root AGENTS.md).
 */
export const ENCOUNTER = {
  arrivalTitle: "🎁 P'Seed เจออะไรบางอย่างระหว่างที่พวกคุณทำงาน",
  /** Under the mentions of exactly the students who earned one. */
  arrival: (minutes: number) => `อยู่ในห้องเสียงด้วยกันครบ ${minutes} นาที P'Seed เลยหยิบกล่องมาให้ กดเปิดได้เลย`,
  open: "🎁 เปิดกล่อง",
  /** Always on the card: the fixed odds, and that it is free. */
  odds: (o: { common: number; rare: number; very_rare: number }) =>
    `โอกาส: ธรรมดา ${o.common}% · หายาก ${o.rare}% · หายากมาก ${o.very_rare}% · ฟรี ไม่มีอะไรต้องซื้อ`,
  /** Who the button is for. */
  onlyYou: "ปุ่มนี้เปิดกล่องของคนที่ถูกแท็กเท่านั้น",
  rarity: { common: "ธรรมดา", rare: "หายาก", very_rare: "หายากมาก" } as const,
  openedTitle: (rarity: string) => `✨ ${rarity}!`,
  opened: (look: string) => `ได้ **${look}** ให้ทีมคุณ`,
  wear: "เปิดเกาะเพื่อใส่ให้ต้นไม้ของทีม",
  more: (n: number) => `ยังมีกล่องรออีก ${n} กล่อง กดเปิดได้อีก`,
  notYours: "ยังไม่ถึงตาคุณ อยู่ในห้องด้วยกันอีกสักพัก แล้ว P'Seed จะมาหา",
  staff: "กล่องของ P'Seed มีไว้ให้นักเรียน",
  noPlot: "กล่องรอคุณอยู่ เข้าทีมหรือจองแปลงบนเกาะก่อน แล้วกลับมาเปิดได้เลย",
  kept: "ทีมคุณมีของทุกแบบที่ P'Seed มีแล้ว P'Seed เก็บกล่องไว้ให้ครั้งหน้า",
  /** The reveal picture's alt text. */
  revealAlt: (look: string) => `P'Seed เปิดกล่อง ได้ ${look}`,
  arrivalAlt: "P'Seed ถือกล่องมาวางให้",
};

/**
 * The peer update round (updateRound.ts, 20261130140000): one message a night
 * in the news channel, in the voice of P'Seed (PassionSeed's pixel mascot, the
 * round's host, the same character as Career Radar's guide). Sent 5 minutes before the round with a mention of each student who
 * booked (the one ping; edits never ping), edited into the round at its time
 * (the speaking order and the 3 things each person says out loud), then into
 * a short close. Statements only: no question to anyone, no guilt, no streak,
 * no count of who did not come, no promise of a night that may not happen.
 * Peers talk to peers; no mentor is promised. `at` is the round's time as a
 * Discord timestamp (unix seconds). DRAFT for the three-model Thai review.
 */
export const UPDATE_ROUND = {
  pingTitle: "🌱 อีก 5 นาที วงเล่าความคืบหน้าเริ่มที่กองไฟ",
  ping: (at: number) => `ที่นั่งของคุณรออยู่ เริ่ม <t:${at}:t>\nเข้าห้องเสียงกองไฟได้เลย P'Seed จะบอกลำดับให้ตอนเริ่ม`,
  roundTitle: "🔥 วงเล่าความคืบหน้าเริ่มแล้ว",
  orderHeading: "ลำดับคนเล่า",
  /** One line per speaker; the mention shows the server display name. */
  orderLine: (n: number, mention: string) => `${n}. ${mention}`,
  prompts: "แต่ละคนเล่าให้เพื่อนฟัง 3 อย่าง\n1. ทำอะไรไปแล้ว\n2. จะทำอะไรต่อ\n3. ติดตรงไหน",
  rhythm: "คนละ 2 ถึง 3 นาที เพื่อนฟังจนจบแล้วค่อยถามหรือช่วยกันคิด มาช้าก็เข้ามาเล่าต่อท้ายได้",
  doneTitle: "🌙 วงเล่าความคืบหน้าคืนนี้จบแล้ว",
  done: "ขอบคุณที่มาเล่าให้เพื่อนฟัง",
  /** The fine print: how to get a seat, and that the room is the shared one. */
  fine: "จองที่นั่งได้บนเกาะ · คุยกันในห้องเสียงกองไฟที่ทุกคนเข้าได้",
  /** The issue line: also how a restarted bot finds its own message of the night. */
  dayLine: (day: string) => `🌱 วงเล่าความคืบหน้า · ${day}`,
};

/** A whole number in [min, max], else null. */
function count(value: unknown, min: number, max: number): number | null {
  const n = Number(value);
  return typeof value === "number" && Number.isInteger(n) && n >= min && n <= max ? n : null;
}

/** A round time as the database sends it ('HH:MI'), else null. */
function roundTime(value: unknown): string | null {
  return typeof value === "string" && /^(1[7-9]|2[01]):[0-5]\d$/.test(value) ? value : null;
}

/**
 * The daily DM's lines from its params (numbers, one flag and the round's
 * time only; anything else is ignored). The round line shows only before the
 * round's own time (`until`, unix seconds), so a DM sent late leaves it out.
 */
export function dailyLines(p: Record<string, any>, nowMs: number = Date.now()): string[] {
  const lines: string[] = [];
  const target = count(p.lanterns?.target, 1, 10000);
  const lit = target ? count(p.lanterns?.lit, 0, target) : null;
  if (target && lit !== null) {
    lines.push(DAILY_DM.lanterns(lit, target));
  } else {
    const active = count(p.active, 0, 10000);
    lines.push(active ? DAILY_DM.active(active) : DAILY_DM.quiet);
  }
  const at = roundTime(p.round?.at);
  const until = Number(p.round?.until);
  if (at && Number.isSafeInteger(until) && nowMs < until * 1000) lines.push(DAILY_DM.round(at));
  if (p.gift === true) lines.push(DAILY_DM.gift);
  const team = count(p.team, 1, 50);
  if (team) lines.push(DAILY_DM.team(team));
  const together = count(p.together, 1, 1440);
  if (together) lines.push(DAILY_DM.together(together));
  return lines;
}

/**
 * Staff channel review posts (20261130120000): the review_needed card and
 * the 09:00 list of work waiting over a day. They ping the reviewer role and
 * the reviewers (shift_quest_reviewer_pings, read at send time). Titles only,
 * never a student's name. Thai reviewed 2026-11-30.
 */
export const REVIEW_ALERT = {
  overdueTitle: "⏰ งานรอรีวิวเกิน 1 วัน",
  overdueCount: (n: number) => `รออยู่ **${n}** งาน รีวิวได้ที่ /review queue หรือเปิดลิงก์ด้านล่าง`,
  /** title is the raw submission title: escaped here and kept out of the link, so it cannot carry a link of its own. */
  overdueItem: (title: string | null | undefined, days: number, url: string | null) =>
    `• **${inertTitle(title)}**${url ? ` · [เปิด](${url})` : ""} · รอ ${days} วัน`,
  overdueMore: (n: number) => `และอีก ${n} งาน`,
  overdueNote: "โพสต์ทุกเช้า 9 โมง จนกว่าจะรีวิวครบ",
};

/**
 * The update DM (kind 'nudge'): from schema 24 it says what happened. The
 * database passes the notice kind and a few fields (shift_quest__notify): the
 * quest title, the milestone, who invited the student to which project. A
 * mentor's own words never come in it; the DM sends the student to the island
 * to read them. Anything else, or an older row with no fields, is the plain
 * "something new" line. DRAFT for the three-model Thai review.
 */
export const NUDGE_DM = {
  // DRAFT (2026-11-30): พี่บิ๊ก and พี่เปา review the work, never a generic พี่เลี้ยง (founder); still no single name.
  approvedTitle: "✅ พี่บิ๊กหรือพี่เปาให้ผ่านแล้ว",
  approved: (title: string, grew: boolean) =>
    `**${title}**${grew ? " ผ่านแล้ว ต้นไม้ของทีมโตขึ้นอีกขั้น" : " ผ่านแล้ว"}\nไปดูความเห็นบนเกาะได้เลย`,
  clarificationTitle: "💬 พี่บิ๊กหรือพี่เปาขอรายละเอียดเพิ่ม",
  clarification: (title: string) => `เรื่อง **${title}**\nอ่านแล้วตอบบนเกาะได้เลย`,
  declinedTitle: "↩️ พี่บิ๊กหรือพี่เปาตรวจงานแล้ว",
  declined: (title: string) => `**${title}** ยังไม่ผ่านรอบนี้\nดูความเห็นบนเกาะแล้วลองอีกรอบได้เลย`,
  /** 20261130120000: a mentor opened the work's review page. No mentor name. Thai reviewed 2026-11-30. */
  seenTitle: "👀 พี่บิ๊กหรือพี่เปาเห็นงานแล้ว",
  seen: (title: string) => `**${title}**\nเปิดดูงานแล้ว ผลจะขึ้นบนเกาะ`,
  /** 20261130120000: a peer checked the work. No peer name, never their line. Thai reviewed 2026-11-30. */
  peerTitle: "✅ เพื่อนเช็กงานแล้ว",
  peer: (title: string) => `**${title}**\nอ่านสิ่งที่เพื่อนฝากไว้บนเกาะได้เลย`,
  inviteTitle: "👋 มีคนชวนเข้าทีม",
  invite: (from: string, project: string) => `**${from}** ชวนเข้าทีม **${project}**\nตอบรับบนเกาะได้เลย`,
  /** How to stop it. */
  off: "ปิดข้อความแบบนี้ได้โดยพิมพ์ /settings ในเซิร์ฟเวอร์",
};

/** The update DM's heading and lines from its whitelisted fields (NUDGE_DM); the plain line when they are missing. */
function nudgeDm(p: Record<string, any>): { title: string; body: string } {
  const title = typeof p.title === "string" && p.title.trim() ? safe(p.title, 80) : null;
  switch (p.notice) {
    case "review_approved":
      if (title) return { title: NUDGE_DM.approvedTitle, body: NUDGE_DM.approved(title, typeof p.milestone === "number") };
      break;
    case "review_clarification":
      if (title) return { title: NUDGE_DM.clarificationTitle, body: NUDGE_DM.clarification(title) };
      break;
    case "review_declined":
      if (title) return { title: NUDGE_DM.declinedTitle, body: NUDGE_DM.declined(title) };
      break;
    case "review_seen":
      if (title) return { title: NUDGE_DM.seenTitle, body: NUDGE_DM.seen(title) };
      break;
    case "peer_checked":
      if (title) return { title: NUDGE_DM.peerTitle, body: NUDGE_DM.peer(title) };
      break;
    case "project_invite":
      if (typeof p.from === "string" && typeof p.project_name === "string") {
        return { title: NUDGE_DM.inviteTitle, body: NUDGE_DM.invite(safe(p.from, 60), safe(p.project_name, 80)) };
      }
      break;
  }
  return { title: T.dmNudgeTitle, body: T.dmNudge };
}

const PING_ID = /^\d{15,22}$/;

/**
 * The ping line of a staff review post: the role and the reviewers that
 * outbox.ts put in params.pings at send time (shift_quest_reviewer_pings).
 * Only snowflakes pass; nothing when there are none.
 */
function pingLine(params: Record<string, any>): { line: string; users: string[]; roles: string[] } {
  const role = typeof params.pings?.roleId === "string" && PING_ID.test(params.pings.roleId) ? params.pings.roleId : null;
  const users: string[] = Array.isArray(params.pings?.userIds)
    ? params.pings.userIds.filter((id: unknown): id is string => typeof id === "string" && PING_ID.test(id)).slice(0, 10)
    : [];
  const roles = role ? [role] : [];
  return { line: [...roles.map((r) => `<@&${r}>`), ...users.map((u) => `<@${u}>`)].join(" "), users, roles };
}

/** Renders a queued message. Returns null for an unknown kind (it fails permanently). */
export function renderOutbox(
  kind: string,
  params: Record<string, any>,
  memberUserId: string | null,
  peerUserId: string | null
): OutboxRender | null {
  const m = mention(memberUserId);
  const users = [memberUserId, peerUserId].filter((x): x is string => Boolean(x));
  switch (kind) {
    case "review_needed": {
      // 20261130120000: pings the reviewer role and the reviewers (outbox.ts adds them at send time).
      const pings = pingLine(params);
      return {
        title: params.appeal ? "📝 อุทธรณ์ใหม่" : "📝 งานรอรีวิว",
        body: `**${inertTitle(params.title)}** · ครั้งที่ ${params.revision}${pings.line ? `\n${pings.line}` : ""}`,
        note: "เปิดด้วย /review queue",
        mentionUserIds: pings.users,
        mentionRoleIds: pings.roles,
      };
    }
    case "review_overdue": {
      // The 09:00 staff post (20261130120000): titles and links only, never a student's name.
      const pings = pingLine(params);
      const items: Record<string, any>[] = Array.isArray(params.items) ? params.items.slice(0, 10) : [];
      const total = count(params.total, 1, 10000) ?? items.length;
      const lines = items.map((item) =>
        REVIEW_ALERT.overdueItem(
          typeof item?.title === "string" ? item.title : null,
          count(item?.days, 1, 10000) ?? 1,
          typeof params.urls?.[item?.submission_id] === "string" ? params.urls[item.submission_id] : null,
        ),
      );
      if (total > items.length) lines.push(REVIEW_ALERT.overdueMore(total - items.length));
      return {
        title: REVIEW_ALERT.overdueTitle,
        body: [REVIEW_ALERT.overdueCount(total), ...lines, ...(pings.line ? [pings.line] : [])].join("\n"),
        note: REVIEW_ALERT.overdueNote,
        mentionUserIds: pings.users,
        mentionRoleIds: pings.roles,
      };
    }
    case "daily":
      return { title: DAILY_DM.title, body: dailyLines(params).join("\n"), note: `${DAILY_DM.why}\n${T.dmNoReplies}`, mentionUserIds: [] };
    case "proposal_needs_agreement":
      return {
        title: "🧭 เควสต์ที่นักเรียนเสนอ",
        body: `**${safe(params.title, 80)}**`,
        note: "ตกลงขอบเขตและเหรียญได้ที่ /review queue",
        mentionUserIds: [],
      };
    case "help_mentors":
      return params.source === "ownership"
        ? {
            title: "🔑 ติดเรื่องความเป็นเจ้าของงาน",
            body: `${m} · ${OWNERSHIP_ITEM[params.item]?.label ?? "เช็กลิสต์"}`,
            note: "ดูที่ /review help",
            mentionUserIds: users,
          }
        : {
            title: "🙋 ขอความช่วยเหลือจากทีมพี่เลี้ยง",
            body: `${m}\n${quoted(params.summary, 600)}`,
            note: "รับเรื่องได้ที่ /review help",
            mentionUserIds: users,
          };
    case "help_community":
      return {
        title: "🙋 ขอความช่วยเหลือ",
        body: `${m}\n${quoted(params.summary, 900)}`,
        note: "ใครช่วยได้ ตอบในห้องนี้ได้เลย",
        mentionUserIds: users,
      };
    case "celebration":
      return {
        title: "🎉 แชร์ความสำเร็จ",
        body: `${m}${params.title ? ` ผ่านเควสต์ **${safePost(params.title, 80)}**` : ""}\n${quoted(params.body, 900)}`,
        note: "",
        mentionUserIds: users,
      };
    case "recognition":
      return {
        title: "🙌 คำขอบคุณ",
        body: `${m} ขอบคุณ ${mention(peerUserId)}\n${quoted(params.body, 900)}`,
        note: "",
        mentionUserIds: users,
      };
    case "intention":
      return { title: "🔨 กำลังทำ", body: `${m}\n${quoted(params.body, 300)}`, note: "", mentionUserIds: users };
    case "redemption_requested":
      return {
        title: "🎁 คำขอแลกของ",
        body: `**${safe(params.item, 80)}**`,
        note: "ดำเนินการได้ที่ /fulfill",
        mentionUserIds: [],
      };
    case "data_request":
      return {
        title: `🔒 คำขอ${params.kind === "erasure" ? "ลบ" : "แก้ไข"}ข้อมูลใหม่`,
        body: "",
        note: "ดูที่ /admin data",
        mentionUserIds: [],
      };
    case "news_missed":
      // Staff channel only (schema 20): tonight's island news card did not post by 22:30. Params are {day} only.
      return {
        title: NEWS_MISSED.title,
        body: `${NEWS_MISSED.body(params.day)}\n${NEWS_MISSED.check}`,
        note: NEWS_MISSED.note,
        mentionUserIds: [],
      };
    case "nudge":
      return { ...nudgeDm(params), note: `${NUDGE_DM.off}\n${T.dmNoReplies}`, mentionUserIds: [] };
    case "away": {
      // Only the next quest the bot read from the student's own board (outbox.ts awayParams); nothing else passes.
      const next = typeof params.next === "string" && params.next.trim() ? safe(params.next, 80) : null;
      const body = next ? (params.begin === true ? AWAY_DM.begin(next) : AWAY_DM.carryOn(next)) : AWAY_DM.body;
      return { title: AWAY_DM.title, body, note: `${AWAY_DM.why}\n${T.dmNoReplies}`, mentionUserIds: [] };
    }
    case "reminder":
      return {
        title: T.dmReminderTitle,
        body: T.dmReminder(Number(params.open_quests ?? 0)),
        note: `${T.dmReminderOff}\n${T.dmNoReplies}`,
        mentionUserIds: [],
      };
    case "island_weekly": {
      // The image and any opt-in names come from shift_quest_island_post_map() at send time.
      const count = Number(params.goal_count ?? 0);
      const target = Number(params.goal_target ?? 0);
      return {
        title: "🏝️ เกาะ SHIFT High สัปดาห์นี้",
        body: target > 0 ? `🎯 เป้าหมายของเกาะ ${meter(count, target)} **${count}**/${target} โปรเจกต์` : "",
        note: "",
        mentionUserIds: [],
      };
    }
    default:
      return null;
  }
}

const AWARD_REASON: Record<string, string> = {
  awards_paused: "ระบบเหรียญพักอยู่ตอนรีวิว จึงยังไม่มีเหรียญสำหรับงานนี้",
  no_reward_rule: "เควสต์นี้ไม่มีเหรียญตอนที่คุณเลือก",
  reward_not_agreed: "เควสต์ที่เสนอเองนี้ยังไม่ได้ตกลงเรื่องเหรียญก่อนส่งงาน",
  distinct_not_confirmed: "เป็นเควสต์ซ้ำ ผู้รีวิวยังไม่ได้ยืนยันว่าเรียนรู้ต่างจากครั้งก่อน",
  contributions_pending: "รอเพื่อนร่วมทีมยืนยันส่วนที่ทำก่อน",
  team_allocation_missing: "ยังไม่มีกติกาแบ่งเหรียญสำหรับงานทีม ทีมกำลังตัดสินใจ",
  cap_reached: "ครบจำนวนครั้งสูงสุดของกติกานี้แล้ว",
  split_too_small: "แบ่งแล้วได้น้อยกว่า 1 เหรียญ",
};

export function awardReason(code: string | null | undefined): string {
  return code ? AWARD_REASON[code] ?? code : "";
}

/** The staff awards' names (rule keys from 20261111095000, STAFF_AWARD_KEYS on the website). DRAFT copy. */
export const STAFF_AWARD_LABEL: Record<string, string> = {
  "taught-next-shift": "สอนใน SHIFT รอบถัดไป",
  "helped-most": "ช่วยเพื่อนมากที่สุด",
};

/** What a parent's answer on the island means for the student. DRAFT copy. */
const CONSENT_NOTICE: Record<string, string> = {
  // DRAFT (2026-11-30): the shop is hidden on the island, so the notice no longer points to it.
  granted: "✅ ผู้ปกครองยินยอมแล้ว ชื่อทีมขึ้นบนเกาะได้ (ถ้าทีมเลือกไว้)",
  declined: "ผู้ปกครองยังไม่ยินยอม คุณยังเล่นบนเกาะแบบส่วนตัวได้ตามปกติ",
  withdrawn: "ผู้ปกครองถอนความยินยอมแล้ว คุณยังเล่นบนเกาะแบบส่วนตัวได้ตามปกติ",
};

/** The non-empty parts of a notice, one per line. */
function noticeLines(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join("\n");
}

/**
 * One private notice. The first line is its headline (older notices show only
 * that line), then the team's words as a quote, then a small hint.
 */
export function renderInbox(kind: string, p: Record<string, any>): string {
  switch (kind) {
    case "review_approved": {
      const award = p.award as { issued?: boolean; amount?: number; reason?: string } | null;
      return noticeLines(
        `✅ **${safe(p.title, 80)}** ผ่านแล้ว${award?.issued ? ` · ได้ **${award.amount}** Passioncoin` : ""}`,
        !award?.issued && award?.reason && `-# ${awardReason(award.reason)}`,
        p.feedback && quoted(`ความเห็น: ${p.feedback}`, 310),
        "-# อยากแชร์ให้คนอื่นเห็นไหม ใช้ /celebrate ได้ ไม่บังคับ และดูตัวอย่างก่อนโพสต์เสมอ"
      );
    }
    case "review_clarification":
      return noticeLines(
        `💬 **${safe(p.title, 80)}** ขอข้อมูลเพิ่ม`,
        quoted(p.feedback, 300),
        "-# แก้แล้วกด 📋 งานที่ส่งไว้ด้านล่างเพื่อส่งใหม่"
      );
    case "review_declined":
      return noticeLines(
        `↩️ **${safe(p.title, 80)}** ยังไม่ผ่าน`,
        quoted(p.feedback, 300),
        "-# อุทธรณ์ ปรับใหม่ หรือเก็บงานได้จาก 📋 งานที่ส่งไว้ ไม่มีการหักอะไร"
      );
    case "award_issued":
      return `🪙 ได้ **${p.amount}** Passioncoin จาก **${safe(p.title, 80)}**`;
    case "reversal":
      return noticeLines(
        `🪙 มีการปรับคืน **${p.amount}** Passioncoin`,
        quoted(`เหตุผล: ${p.reason ?? ""}`, 310),
        "-# ถ้าไม่เห็นด้วย ใช้ /help ส่งถึงพี่บิ๊กหรือพี่เปาได้"
      );
    // 20261130120000: a mentor opened the work; a peer checked it. No names, never a peer's line. Thai reviewed 2026-11-30.
    case "review_seen":
      // DRAFT (2026-11-30).
      return `👀 พี่บิ๊กหรือพี่เปาเปิดดูงาน **${safe(p.title, 80)}** แล้ว ผลจะขึ้นบนเกาะ`;
    case "peer_checked":
      return noticeLines(`✅ มีเพื่อนเช็กงาน **${safe(p.title, 80)}** แล้ว`, "-# อ่านสิ่งที่เพื่อนฝากไว้บนเกาะ ในหน้าเควสต์");
    case "project_invite":
      return `👋 ${safe(p.from, 60)} ชวนคุณเข้าโปรเจกต์ **${safe(p.project_name, 80)}**`;
    case "contribution_requested":
      return noticeLines(`🤝 ${safe(p.from, 60)} ใส่ชื่อคุณในงาน **${safe(p.title, 80)}**`, "-# ยืนยันส่วนที่คุณทำได้ด้านล่าง");
    case "recognition_request":
      return noticeLines(`🙌 ${safe(p.from, 60)} อยากชื่นชมคุณในห้องสาธารณะ`, "-# ตอบได้ด้านล่าง");
    case "proposal_agreed":
      return noticeLines(
        `🧭 พี่บิ๊กหรือพี่เปาตกลงขอบเขตเควสต์ **${safe(p.title, 80)}** แล้ว · ${p.amount ? `ผ่านรีวิวได้ **${p.amount}** Passioncoin` : "ไม่มีเหรียญ"}`,
        p.note && quoted(`หมายเหตุ: ${p.note}`, 410)
      );
    case "help_claim":
      return `🙋 ${safe(p.by, 60)} รับเรื่อง "${safe(p.summary, 120)}" แล้ว จะตอบในห้องกลุ่ม`;
    case "help_resolve":
      return noticeLines(`✅ ปิดเรื่อง "${safe(p.summary, 120)}" แล้ว`, p.note && quoted(p.note, 400));
    case "redemption_start":
      return `🎁 กำลังดำเนินการ **${safe(p.item, 80)}**`;
    case "redemption_complete":
      return `🎁 **${safe(p.item, 80)}** เสร็จเรียบร้อย`;
    case "redemption_cancel":
      return `🎁 ยกเลิกคำขอ **${safe(p.item, 80)}** และคืนเหรียญแล้ว${p.note ? ` (${safe(p.note, 200)})` : ""}`;
    case "unlock_earned":
      return `🎁 โปรเจกต์ของคุณถึงเป้าแล้ว ได้ **${safe(p.label, 80)}**${p.amount ? ` และ ${p.amount} Passioncoin` : ""}`;
    case "recognized":
      // The reason is what the admin was told the student sees (stored up to 500 characters).
      return `🌟 พี่บิ๊กหรือพี่เปาชื่นชมงานของคุณ${p.category ? ` (${safe(p.category, 80)})` : ""}${p.reason ? `: ${safe(p.reason, 500)}` : ""}${p.amount ? ` พร้อม ${p.amount} Passioncoin` : ""}`;
    case "squad_invite":
      return `🤝 ${p.from ? safe(p.from, 60) : "เพื่อน"} ชวนคุณเข้าสควอด **${safe(p.name, 80)}** ตอบรับหรือปฏิเสธได้`;
    case "staff_award":
      return noticeLines(
        `🏅 พี่บิ๊กหรือพี่เปามอบรางวัล${STAFF_AWARD_LABEL[p.rule_key] ? ` **${STAFF_AWARD_LABEL[p.rule_key]}**` : ""} ให้คุณ · ได้ **${Number(p.amount ?? 0)}** Passioncoin`,
        p.reason && quoted(`เหตุผล: ${p.reason}`, 510)
      );
    case "consent_recorded":
      return noticeLines(
        CONSENT_NOTICE[p.state] ?? "มีการบันทึกความยินยอมของผู้ปกครองแล้ว",
        "-# ดูรายละเอียดได้บนเว็บเกาะ"
      );
    default:
      return "มีอัปเดตใหม่";
  }
}
