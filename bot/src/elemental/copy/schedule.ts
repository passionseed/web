import { ELEMENT_LABELS, type ElementKey } from "../../../../lib/elemental/core/index";

/**
 * Scheduled posts (E19): the opening post, the campfire call with its legend,
 * the nightly card, the staff note for a missed post, and the Host tools
 * /el post-now and /el card-override.
 *
 * Functional placeholders only: every Thai line waits for a native review
 * before the event ([TH-REVIEW]). No marketing copy, no names, no contacts.
 * Element names come from facts.ts (ELEMENT_LABELS), not from this file.
 */

function label(element: ElementKey): string {
  return ELEMENT_LABELS[element].th;
}

/** What the nightly caption shows: numbers only (elemental_bot_totals, and the island's plots for fullBoards). */
export interface CaptionTotals {
  helped: number;
  helpedToday: number;
  checkedIn: number;
  teamsTotal: number;
  /** The element with the most tests today (tester entries), or null. */
  topElement: ElementKey | null;
  /** Filled board columns per element (the island's growth, since 20261206210000). */
  levels: Partial<Record<ElementKey, number>>;
  /** Teams with all 7 board columns filled; the line is left out when undefined. */
  fullBoards?: number;
}

/** Copied from facts.ts ELEMENTAL.demoDay (the bot cannot import facts.ts); schedule.test.ts holds them equal. */
export const DEMO_DAY = { venueTh: "ตึก CSII จุฬาฯ", from: "13:00", to: "17:00" } as const;

/** Where a student gets in now: their own seat page on the web, not a /join code. */
/** The public island page on the web (app/hackathon/island): the plot list and element levels, live. */
export const ISLAND_WEB_URL = "https://passionseed.org/hackathon/island";
const LINK_TH = "กดปุ่ม \"เข้า Discord ด้วยบัญชีของเรา\" ในหน้าที่นั่งของคุณบน passionseed.org (ลิงก์อยู่ในอีเมลยืนยันการสมัคร)";

// [TH-REVIEW] the web island link under the nightly card and the campfire island: "See the whole island on the web".
const SCHEDULE_ISLAND_WEB = `ดูเกาะทั้งเกาะบนเว็บ: <${ISLAND_WEB_URL}>`;

export const SCHEDULE = {
  // --- Opening post (news channel, Fri 4 Dec 19:00 by default). ---
  // [TH-REVIEW] opening post: the event starts. 1: can't see the rooms yet? connect Discord on your seat page
  // (no code any more, founder decision 2026-11-30). 2: teams from the web already have a plot. 3: no team yet?
  // pick an element in #start-here, then /team create.
  opening: (startHere: string | null) =>
    [
      "Elemental เริ่มแล้ว",
      "",
      `1. ยังเข้าห้องอื่นไม่ได้? ${LINK_TH}`,
      "2. ทีมที่ตั้งไว้บนเว็บ มีแปลงบนเกาะให้แล้ว",
      `3. ยังไม่มีทีม? กดปุ่มเลือกธาตุ${startHere ? ` ในห้อง <#${startHere}>` : " ในห้อง #start-here"} แล้วตั้งทีมด้วย /team create`,
    ].join("\n"),
  // [TH-REVIEW] alt text of the island picture.
  islandAlt: "เกาะ Elemental",

  // --- Campfire call (news channel, default 19:55 for 20:00). ---
  // [TH-REVIEW] the call: the campfire starts soon; {voice} is a link to the campfire voice channel.
  call: (voice: string | null) =>
    voice ? `กองไฟกำลังจะเริ่ม เข้ามาที่ <#${voice}> ได้เลย` : "กองไฟกำลังจะเริ่ม",
  // [TH-REVIEW] first line in the campfire chat, above the island: how many plots are on it.
  campfireHeader: (teams: number) => `เกาะคืนนี้: ${teams} ทีม (เลขแปลง · ธาตุ · โปรเจกต์ อยู่ด้านล่าง)\n${SCHEDULE_ISLAND_WEB}`,
  // [TH-REVIEW] the island has no team yet.
  campfireEmpty: "เกาะคืนนี้: ยังไม่มีทีม",
  // [TH-REVIEW] the legend went as a .txt file because it is long.
  legendFile: (teams: number) => `รายชื่อแปลงทั้ง ${teams} แปลงอยู่ในไฟล์นี้ (เลขแปลง · ธาตุ · โปรเจกต์)`,
  /** The element as the legend shows it (facts.ts label). */
  legendElement: (element: ElementKey) => label(element),

  // --- Nightly card (news channel, 20:30). ---
  // [TH-REVIEW] the nightly caption: totals as text (the picture has digits only).
  // The first line counts tester entries (elemental_bot_totals 'helped'), so it says tests, not people helped:
  // "Tested with real people {helped} times (today +{helpedToday})". One person can be logged twice.
  // The island grows with the evidence on each team's board (founder decision 2026-12-06), so the
  // element line counts filled board columns ("Board columns written so far: Water 12 · ..."), the
  // full-board line counts teams with all 7 columns written ("Teams with all 7 board columns written:
  // {n} of {teams}"), and the top-element line says tests, not growth ("Element with the most tests
  // with real people today: X" / "No element has logged /tester today yet").
  caption: (t: CaptionTotals) => {
    const lines = [
      `ทดสอบกับคนจริงไปแล้ว ${t.helped} ครั้ง (วันนี้ +${t.helpedToday})`,
      `ทีมที่เช็กอินวันนี้ ${t.checkedIn} จาก ${t.teamsTotal} ทีม`,
    ];
    if (t.fullBoards !== undefined) lines.push(`ทีมที่เขียนบอร์ดครบ 7 ช่องแล้ว ${t.fullBoards} จาก ${t.teamsTotal} ทีม`);
    lines.push(t.topElement ? `ธาตุที่ทดสอบกับคนจริงมากที่สุดวันนี้: ${label(t.topElement)}` : "วันนี้ยังไม่มีธาตุไหนบันทึก /tester");
    const levels = (Object.keys(ELEMENT_LABELS) as ElementKey[]).map((e) => `${label(e)} ${t.levels[e] ?? 0}`);
    lines.push(`ช่องบนบอร์ดที่เขียนแล้ว: ${levels.join(" · ")}`);
    lines.push(SCHEDULE_ISLAND_WEB);
    return lines.join("\n");
  },
  // [TH-REVIEW] the leaderboard under the nightly island GIF (labels only; numbers are pixel digits).
  // The plaques keep counting tests with real people; the element race and the top three now count
  // filled board columns (founder decision 2026-12-06).
  board: {
    tests: "ทดสอบกับคนจริง (ครั้ง)",
    today: "วันนี้",
    checkedIn: "ทีมที่เช็กอินวันนี้",
    ofTeams: (n: number) => `จาก ${n} ทีม`,
    // [TH-REVIEW] "Board columns written, by element".
    race: "ช่องบนบอร์ดที่เขียนแล้ว แยกตามธาตุ",
    element: Object.fromEntries((Object.keys(ELEMENT_LABELS) as ElementKey[]).map((e) => [e, label(e)])) as Record<ElementKey, string>,
    teams: (n: number) => `${n} ทีม`,
    // [TH-REVIEW] the top three show team names (founder decision 2026-12-05), ranked by board columns
    // written (2026-12-06): "Teams with the most complete boards".
    top: "ทีมที่เขียนบอร์ดครบที่สุด",
    // Before a plot number, for a top team whose name is empty.
    plot: "แปลง",
    // [TH-REVIEW] "No team has written on its board yet, be the first."
    topEmpty: "ยังไม่มีทีมไหนเขียนบนบอร์ด เป็นทีมแรกได้เลย",
  },
  // [TH-REVIEW] alt text of the nightly card when it is one picture (staff override, web card, pixel card).
  cardAlt: "การ์ดประจำคืน Elemental",
  // [TH-REVIEW] alt text of the nightly card's first picture: the moving island map; trees grow with
  // the board columns each team has written.
  cardMapAlt: "แผนที่เกาะ Elemental คืนนี้ ธงบอกธาตุของแต่ละแปลง ต้นไม้โตตามช่องบนบอร์ดที่ทีมเขียนแล้ว คนรอบกองไฟคือทีมที่เช็กอินวันนี้",
  // [TH-REVIEW] alt text of the nightly card's second picture: the numbers panel.
  cardBoardAlt: "ตัวเลขประจำคืน Elemental: จำนวนการทดสอบกับคนจริง ทีมที่เช็กอินวันนี้ ช่องบนบอร์ดที่เขียนแล้วของแต่ละธาตุ และทีมที่เขียนบอร์ดครบที่สุด",

  // --- Check-in nudge (each team's OWN channel, 21:00 from Sat 5 to Wed 9 Dec). ---
  // [TH-REVIEW] the nudge, only for a team with no check-in today (no /checkin, /tester, lesson or
  // board edit by a member); mentions nobody, never a DM. Carries the check-in button (nudgeButton).
  // "Your team hasn't checked in today. Any one of these counts, before midnight: work on the team
  // board, log someone you talked to with /tester, or press the button below."
  nudge: "วันนี้ทีมยังไม่ได้เช็กอิน ก่อนเที่ยงคืนทำอย่างใดอย่างหนึ่งก็นับแล้ว: แก้บอร์ดของทีม บันทึกคนที่ได้คุยด้วย /tester หรือกดปุ่มด้านล่าง",
  // [TH-REVIEW] the nudge's button label: "Check in today".
  nudgeButton: "เช็กอินวันนี้",
  // [TH-REVIEW] staff only: /el post-now kind:nudge result.
  nudgeNowDone: (sent: number, failed: number) =>
    sent === 0 && failed === 0
      ? "ทุกทีมเช็กอินวันนี้แล้ว ไม่มีทีมไหนต้องเตือน"
      : `เตือนเช็กอินแล้ว ${sent} ทีม${failed ? ` (ส่งไม่สำเร็จ ${failed} ทีม ลองใหม่ด้วย /el post-now)` : ""}`,

  // --- Demo Day post (news channel, Sat 12 Dec, the one post after hand-in). ---
  // [TH-REVIEW] Demo Day: "It's Demo Day. Thank you, every team, for talking to real people all week." /
  // "The whole island tested with real people {helped} times, from {teams} teams." (tester entries, not people) /
  // "Invited teams: see you at {venue}, {from} to {to}."
  // The venue and hours are facts.ts ELEMENTAL.demoDay (a parity test holds them equal).
  demo: (t: CaptionTotals) =>
    [
      "วันนี้ Demo Day แล้ว ขอบคุณทุกทีมที่ออกไปคุยกับคนจริงตลอดสัปดาห์",
      `ทั้งเกาะทดสอบกับคนจริงไปแล้ว ${t.helped} ครั้ง จาก ${t.teamsTotal} ทีม`,
      `ทีมที่ได้รับเชิญ เจอกันที่${DEMO_DAY.venueTh} ${DEMO_DAY.from} ถึง ${DEMO_DAY.to}`,
    ].join("\n"),

  // --- Staff note: a post still unsent 15 minutes after its time. ---
  // [TH-REVIEW] staff note; {post} is the post's name below, {time} Bangkok HH:MM, {news} the news channel.
  missed: (post: string, day: string, time: string, news: string | null) =>
    `${post} ของวันที่ ${day} เวลา ${time} ยังส่งไม่สำเร็จหลังผ่านไป 15 นาที บอทยังลองส่งต่อ` +
    `${news ? ` ดูในห้อง <#${news}>` : ""} ถ้ายังไม่มี ใช้ /el post-now`,
  // [TH-REVIEW] post names in the staff note and in /el post-now's choices (max 100 characters).
  postName: {
    opening: "โพสต์เปิดงาน",
    call: "ประกาศกองไฟ",
    legend: "เกาะและรายชื่อแปลงในห้องกองไฟ",
    card: "การ์ดประจำคืน",
    nudge: "เตือนเช็กอินในห้องทีม",
    demo: "โพสต์ Demo Day",
  },

  // --- /el post-now ---
  // [TH-REVIEW] /el post-now description (staff tool, max 100 characters).
  postNowDescription: "ส่งโพสต์ตามตารางตอนนี้เลย (เปิดงาน, กองไฟ, รายชื่อแปลง, การ์ด, เตือนเช็กอิน, Demo Day)",
  // [TH-REVIEW] option description: which post.
  postNowKind: "โพสต์ไหน",
  // [TH-REVIEW] post-now done; {where} is a channel mention.
  postNowDone: (post: string, where: string) => `ส่ง${post}แล้วใน <#${where}>`,
  // [TH-REVIEW] post-now: some messages failed (Discord refused or no channel set).
  postNowFailed: (post: string) => `ส่ง${post}ไม่สำเร็จ ตรวจว่าตั้งห้องไว้ใน elemental_settings และบอทโพสต์ในห้องนั้นได้`,

  // --- /el card-override ---
  // [TH-REVIEW] /el card-override description (staff tool, max 100 characters).
  overrideDescription: "ใช้รูปที่วาดเองแทนเกาะในโพสต์เปิดงานและการ์ดของวันนั้น (ไม่ใส่รูป = ยกเลิก)",
  // [TH-REVIEW] option: the image.
  overrideImage: "รูป (png, jpg, gif, webp) ไม่ใส่ = ยกเลิกรูปที่ตั้งไว้",
  // [TH-REVIEW] option: the Bangkok day, YYYY-MM-DD.
  overrideDay: "วันที่ใช้รูปนี้ แบบ 2026-12-04 (ไม่ใส่ = วันนี้)",
  // [TH-REVIEW] override set.
  overrideSet: (day: string) => `ตั้งรูปสำหรับวันที่ ${day} แล้ว ใช้ในโพสต์เปิดงานและการ์ดของวันนั้นเท่านั้น`,
  // [TH-REVIEW] override set, but kept only as Discord's link (no staff channel to keep it in): it may expire within a day.
  overrideSetFragile: (day: string) =>
    `ตั้งรูปสำหรับวันที่ ${day} แล้ว แต่ยังไม่ได้ตั้งห้องทีมงาน (mirror) ลิงก์รูปจึงอาจหมดอายุใน 1 วัน ตั้งใหม่ในวันนั้นอีกครั้ง`,
  // [TH-REVIEW] override cleared.
  overrideCleared: "ยกเลิกรูปที่ตั้งไว้แล้ว โพสต์จะใช้ภาพเกาะตามปกติ",
  // [TH-REVIEW] the day is not YYYY-MM-DD.
  overrideBadDay: "ใส่วันที่แบบ 2026-12-04",
  // [TH-REVIEW] the file is not an image or is over 8 MB.
  overrideBadImage: "ใช้ไฟล์รูป png, jpg, gif หรือ webp ขนาดไม่เกิน 8 MB",
  // [TH-REVIEW] the image could not be downloaded or kept.
  overrideFailed: "เก็บรูปนี้ไม่สำเร็จ ลองอีกครั้ง",
  // [TH-REVIEW] the copy kept in the staff channel; {day} the day it applies to.
  overrideKept: (day: string) => `รูปที่ใช้แทนเกาะสำหรับวันที่ ${day} (ตั้งด้วย /el card-override)`,
} as const;

export type SchedulePostName = keyof typeof SCHEDULE.postName;
