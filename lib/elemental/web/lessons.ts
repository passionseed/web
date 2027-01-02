/**
 * Elemental lessons: short YouTube clips, each part ending in a stop the
 * student answers before the next part opens. Static, typed data plus the
 * pure rules the lesson player (E28) and the server action
 * (./learn-actions.ts) share. No imports, so the player can bundle it.
 *
 * The model is the old hackathon app's interactive lessons, read from ps_app
 * (app/(hackathon)/module/[moduleId].tsx and activity/[nodeId].tsx, last
 * touched at 9d84216):
 * - A module is an ordered list of activities, and the first one not done is
 *   the current one. Here a lesson is an ordered list of parts.
 * - One clip per screen, from a YouTube id. The old screen pulled the id out
 *   of a URL; here the file stores the id itself.
 * - The next activity stays locked until every assessment on the current one
 *   is submitted. Here part n+1 opens once part n's stop is answered.
 * - A text answer can be sent again and replaces the earlier one. The same
 *   goes here: saving a part again overwrites it (one row per member, lesson
 *   and part in SQL).
 * - Left behind: file and image uploads, teammates' answers, NPC chats and
 *   webtoons. A "do it now" stop takes their place: the answer becomes a
 *   'reference' note on the team's project canvas.
 *
 * Saved answers live in elemental_lesson_progress (E09, E21). Lesson and part
 * ids are part of that data, and of the team's 'lesson' badge (ref = lesson
 * id), so never renumber a lesson's parts or rename a lesson once students
 * have saved answers.
 */

/** As elemental_lesson_progress.lesson_id allows (SQL lowercases and trims first). */
export const LESSON_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/;
/** A YouTube video id. */
export const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
/** A Google Drive file id (the part after /file/d/ in a share link). */
export const DRIVE_ID_PATTERN = /^[A-Za-z0-9_-]{25,}$/;
/** A lesson thumbnail: a .jpg under public/elemental/lessons/. */
export const LESSON_THUMBNAIL_PATTERN = /^\/elemental\/lessons\/[A-Za-z0-9_-][A-Za-z0-9_./-]*\.jpg$/;
/** Parts are numbered 0..50 in SQL. */
export const LESSON_PARTS_MAX = 51;
/** elemental_lesson_progress.answer is at most 1000 characters. */
export const LESSON_ANSWER_MAX = 1000;
/** Choice option ids: short and stable, they are what gets saved. */
export const CHOICE_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,31}$/;

/** A written answer to a question about the clip. */
export interface QuestionStop {
  kind: "question";
  prompt: string;
  placeholder?: string;
}

export interface ChoiceOption {
  /** What gets saved as the answer. */
  id: string;
  label: string;
}

/** One pick from a short list. Reflective: there is no right answer. */
export interface ChoiceStop {
  kind: "choice";
  prompt: string;
  options: readonly ChoiceOption[];
}

/** Try it now, then write what came of it: the answer goes on the team's project canvas. */
export interface DoItNowStop {
  kind: "do_it_now";
  prompt: string;
  placeholder?: string;
}

export type LessonStop = QuestionStop | ChoiceStop | DoItNowStop;
export type LessonStopKind = LessonStop["kind"];

export interface LessonPart {
  title: string;
  /**
   * The YouTube clip, or null (or left out) while it is still to be picked
   * (TODO): the player shows a placeholder. Never set together with driveId.
   */
  youtubeId?: string | null;
  /**
   * A Google Drive video instead ("anyone with the link" can view), for
   * lessons YouTube would not take. One Drive file per part, so a Drive part
   * never has start or end. Never set together with youtubeId.
   */
  driveId?: string;
  /** Where the part starts in the YouTube clip, in whole seconds (default 0). */
  start?: number;
  /** Where the part stops playing, in whole seconds from the clip's start, after `start` (default: the clip's end). */
  end?: number;
  /** Every part but the last must have one. On the last it is optional. */
  stop: LessonStop | null;
}

export interface Lesson {
  id: string;
  title: string;
  /**
   * The list card's picture: a path like /elemental/lessons/<id>.jpg (the file
   * lives in public/). Left out: the first part's YouTube thumbnail, else a
   * plain placeholder.
   */
  thumbnail?: string;
  parts: readonly LessonPart[];
}

/**
 * The lessons: the research, interview and ideation workshop of Sat 5 Dec 2026
 * (L2 "Find your one person" and the session around it), cut into six lessons,
 * then three from that evening's build session (tools, SeedStack, design),
 * then six from the EnLAW guest talk of Sun 6 Dec (environmental law: the
 * Klity case, evidence, local powers) and eight of its Q&A answers, then ten
 * from the Chiang Mai Breath Council talk that afternoon (smoke sources, fire
 * data, corn, incentives, funding, volunteers, haze, hotspot KPIs, air data),
 * then six from the Mekong School's Q&A of Mon 7 Dec (citizen science, field
 * tests, toxins in the food chain, arsenic, test kits and filters, air).
 * Clips the YouTube upload cap blocked are on Google Drive, one file per part.
 * Each lesson is one unlisted video on the Passion Seed YouTube channel; a
 * part plays its stretch of that video (start/end), so the pause cards
 * burned into the video between parts are never shown here: the stop below
 * the clip takes their place.
 *
 * Titles, part titles and most prompts quote the workshop slides or the
 * host's (or guest speaker's) own words. [TH-REVIEW] marks the ones written for the player.
 */
export const LESSONS: readonly Lesson[] = [
  {
    id: "system-map",
    title: "ไอเดียเจ๋งแค่ไหน ก็ไม่มีความหมาย ถ้าแก้ปัญหา ที่ไม่มีใครมีจริง",
    parts: [
      {
        title: "ทำไมไม่ทำโปรดักต์เลย?",
        youtubeId: "c_pQcSlqZl4",
        end: 23,
        // The host's question to the room.
        stop: { kind: "question", prompt: "ทำไมเราไม่ทำโปรดักต์เลย ทำฟีเจอร์ให้มันเยอะที่สุด?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "วาดทั้งระบบ ก่อนเลือกจุดแก้: System map ฝุ่น PM2.5",
        youtubeId: "c_pQcSlqZl4",
        start: 29,
        end: 135,
        // [TH-REVIEW] the host's ask, with the parts of a system map from the slide.
        stop: { kind: "do_it_now", prompt: "ลองเขียน System map ของปัญหาที่ทีมอยากแก้: ปัญหา · สาเหตุ · ผลกระทบ · ข้อที่ยังสงสัย" },
      },
      { title: "เลือกจุดที่จะแก้", youtubeId: "c_pQcSlqZl4", start: 142, end: 221, stop: null },
    ],
  },
  {
    id: "three-circles",
    title: "ก่อนสัมภาษณ์: วาง Assumption แล้วหาคนจาก 3 วง",
    parts: [
      {
        title: "วาง Assumption และหาคนจาก 3 วง",
        youtubeId: "p525QCoWBGw",
        end: 116,
        // The host's question, tidied from the recording.
        stop: { kind: "question", prompt: "ถ้าอยากสัมภาษณ์คนวง 1 กับวง 3 น้องจะหาคนพวกนี้ได้จากทางไหน?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "ตัวอย่าง: ฝุ่น PM ในเมืองเยอะ",
        youtubeId: "p525QCoWBGw",
        start: 123,
        end: 170,
        // The host's ask.
        stop: { kind: "do_it_now", prompt: "ลองเขียนออกมาก่อน คนที่เราน่าจะเข้าถึงได้ (วง 1 · วง 2 · วง 3)" },
      },
      { title: "ทำไมวง 1 กับวง 3 สำคัญ", youtubeId: "p525QCoWBGw", start: 177, end: 216, stop: null },
    ],
  },
  {
    id: "mom-test",
    title: "ทำไม คำตอบ ถึงหลอกเรา (Mom Test)",
    parts: [
      {
        title: "คุยกับคนจริง อย่างปลอดภัย",
        youtubeId: "aURPS4LRcMw",
        end: 72,
        // [TH-REVIEW] the host's example question, then a question written for the player.
        stop: { kind: "question", prompt: "“มาแฮกกาธอนเป็นไง สนุกไหม?” ถ้าถามแบบนี้ จะได้คำตอบแบบไหน?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "ทำไม คำตอบ ถึงหลอกเรา",
        youtubeId: "aURPS4LRcMw",
        start: 79,
        end: 222,
        // [TH-REVIEW] the slide's leading question, then an ask written for the player.
        stop: { kind: "question", prompt: "“ฝุ่นเยอะแบบนี้ แย่ใช่ไหมครับ?” ลองเปลี่ยนเป็นคำถามที่ได้ความจริง", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "คำถามเดียว เปลี่ยนคำตอบทั้งหมด", youtubeId: "aURPS4LRcMw", start: 229, end: 261, stop: null },
    ],
  },
  {
    id: "people-to-ideas",
    title: "3 วิธี จากเรื่องที่ได้ยิน สู่ไอเดีย",
    parts: [
      {
        title: "ฟังคำตอบ แล้วแยกให้ออก · Design thinking กับ Workaround hunt",
        youtubeId: "1Mf0i5RWzSc",
        end: 193,
        stop: {
          kind: "choice",
          // [TH-REVIEW] written for the player; the options are the slide's three ways.
          prompt: "3 วิธี จากเรื่องที่ได้ยิน สู่ไอเดีย: ทีมเราจะใช้วิธีไหน?",
          options: [
            { id: "design-thinking", label: "Design thinking" },
            { id: "workaround-hunt", label: "Workaround hunt" },
            { id: "opportunity-tree", label: "Opportunity tree" },
          ],
        },
      },
      {
        title: "Opportunity tree: ตัวอย่างฝุ่น PM2.5",
        youtubeId: "1Mf0i5RWzSc",
        start: 200,
        end: 252,
        // The host's ask.
        stop: { kind: "do_it_now", prompt: "เอา 3 ปัญหาที่เขาพูดจริง มาคิดวิธีแก้ 3 ไอเดีย" },
      },
    ],
  },
  {
    id: "test-before-build",
    title: "ยังไม่ต้องทำโปรดักต์ เอาไปทดสอบก่อน",
    parts: [
      {
        title: "ทดสอบไอเดียก่อนสร้าง",
        youtubeId: "GLTVAYiV7ow",
        end: 69,
        // The host's question to the room.
        stop: { kind: "question", prompt: "แต่ละคนคิดว่า เราควรเริ่มคิดโปรดักต์ตอนไหน?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "เริ่มคิดโปรดักต์ตอนไหน", youtubeId: "GLTVAYiV7ow", start: 76, end: 109, stop: null },
    ],
  },
  {
    id: "six-steps",
    title: "สรุป: 6 ขั้น จากระบบ ถึงไอเดีย",
    parts: [{ title: "6 ขั้น จากระบบ ถึงไอเดีย", youtubeId: "ddiikU_agtQ", end: 122, stop: null }],
  },
  // The evening build session of the same day.
  {
    id: "tablet-storyboard",
    title: "มีแค่แท็บเล็ต: วาดแอปเป็นสตอรีบอร์ดก่อน แล้วค่อยสั่ง AI",
    parts: [
      {
        title: "สำหรับคนที่ไม่มีคอม",
        youtubeId: "10t_ylj0oz4",
        end: 45,
        // The host's ask.
        stop: { kind: "do_it_now", prompt: "วาดแอปของเราออกมาเป็นสตอรีบอร์ดก่อน ยิ่งละเอียดยิ่งดี" },
      },
      {
        title: "AI Studio กับ v0",
        youtubeId: "10t_ylj0oz4",
        start: 52,
        end: 90,
        stop: {
          kind: "choice",
          // [TH-REVIEW] the host's question, tidied from the recording; the options are the two tools as he described them.
          prompt: "อยากแก้ไขได้เยอะ หรืออยากให้สวยไปเลย?",
          options: [
            { id: "ai-studio", label: "AI Studio: พิมพ์ได้เยอะ" },
            { id: "v0", label: "v0: สวย แต่พิมพ์ได้ราว 7-8 ข้อความต่อวัน" },
          ],
        },
      },
      { title: "ลองทำแอปง่าย ๆ", youtubeId: "10t_ylj0oz4", start: 97, end: 119, stop: null },
    ],
  },
  {
    id: "install-seedstack",
    title: "ติดตั้ง SeedStack ใน 8 ขั้น",
    parts: [
      {
        title: "OpenCode กับ DeepSeek",
        youtubeId: "e9c0DQdP5w0",
        end: 85,
        // The host's question to the room.
        stop: { kind: "question", prompt: "มีใครรู้บ้างว่า สกิลของ AI มันคืออะไร?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "สกิลของ AI · แบบ A กับ แบบ B",
        youtubeId: "e9c0DQdP5w0",
        start: 92,
        end: 150,
        stop: {
          kind: "choice",
          // [TH-REVIEW] written for the player; the options quote the whiteboard's step 8.
          prompt: "ทีมเราจะใช้แบบไหน?",
          options: [
            { id: "guidance-build", label: "แบบ A: อยากเรียนรู้ ทำทีละขั้นกับ AI" },
            { id: "auto-build", label: "แบบ B: เวลาน้อย อยากได้ลิงก์ไวสุด" },
          ],
        },
      },
      { title: "4 เครื่องมือที่จะมาตอนแอปต้องใช้", youtubeId: "e9c0DQdP5w0", start: 157, end: 194, stop: null },
    ],
  },
  {
    id: "make-it-yours",
    title: "อยากทำเว็บให้สวยขึ้น: หา reference จาก Pinterest",
    parts: [
      {
        title: "หา reference จาก Pinterest",
        youtubeId: "PLXIuNQSzCg",
        end: 99,
        // [TH-REVIEW] the host's ask, tidied from the recording.
        stop: { kind: "do_it_now", prompt: "หาเว็บที่ชอบใน Pinterest แล้วส่งรูปให้ AI ทำเว็บ" },
      },
      {
        title: "บอก AI ว่าอยากแก้อะไร",
        youtubeId: "PLXIuNQSzCg",
        start: 106,
        end: 174,
        // The host's words.
        stop: { kind: "question", prompt: "อยากแก้อะไรในเว็บของเรา? บอกมันไปได้เลย", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "localhost กับลิงก์ที่แชร์ได้", youtubeId: "PLXIuNQSzCg", start: 181, end: 258, stop: null },
    ],
  },
  // The EnLAW talk, Sun 6 Dec 2026.
  {
    id: "klity",
    title: "คลิตี้ / สายธารแห่งเวลา / สายธารแห่งชีวิต",
    parts: [
      {
        title: "ความผิดปกติของลำน้ำ",
        youtubeId: "p2bZXXqQ3oA",
        end: 107,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "สิ่งที่เริ่มสื่อให้คนรู้ถึงความผิดปกติของลำน้ำ คืออะไร?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "ชาวบ้านเริ่มฟ้องคดีต่อศาล",
        youtubeId: "p2bZXXqQ3oA",
        start: 114,
        end: 233,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "นอกจากบริษัทที่ปล่อยตะกั่วลงลำห้วย ชุมชนฟ้องใครอีก?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "ชาวบ้านในพื้นที่มีค่าตะกั่วสูงเกินมาตรฐาน", youtubeId: "p2bZXXqQ3oA", start: 240, end: 296, stop: null },
    ],
  },
  {
    id: "connected-rivers",
    title: "สายน้ำคือระบบนิเวศที่เชื่อมต่อ",
    parts: [
      {
        title: "ประเด็นสำคัญคือว่าห้ามแล้วยังไง",
        youtubeId: "VY3pbPxiNZM",
        end: 112,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ชาวบ้านรู้ว่ามีสารพิษ ทำไมเขายังต้องกิน?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "มันมาอยู่ในห่วงโซ่อาหาร",
        youtubeId: "VY3pbPxiNZM",
        start: 119,
        end: 233,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "สารพิษในลำน้ำ มาถึงเราได้ยังไง?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "การฟื้นฟูเป็นเรื่องที่ยากมาก", youtubeId: "VY3pbPxiNZM", start: 240, end: 290, stop: null },
    ],
  },
  {
    id: "pollution-evidence",
    title: "เก็บข้อมูลพยานหลักฐาน",
    parts: [
      {
        title: "ถ่ายรูปที่มีช่วงเวลา วัน สถานที่ ปริมาณ",
        youtubeId: "qfOm8BeR56A",
        end: 100,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ถ้าชุมชนไม่มั่นใจการตรวจของรัฐ ทำอะไรได้บ้าง?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "พยานหลักฐานในการเรียกร้องความเสียหาย", youtubeId: "qfOm8BeR56A", start: 107, end: 146, stop: null },
    ],
  },
  {
    id: "after-the-lawsuit",
    title: "การแก้ไขปัญหาเรื่องสิ่งแวดล้อมมันใช้เวลานานมาก",
    parts: [
      {
        title: "ฟ้องเรียกค่าเสียหายจากบริษัท",
        youtubeId: "Ggoa_RPrVzs",
        end: 70,
        // The speaker's own question.
        stop: { kind: "question", prompt: "ถ้าเขาทำแล้วเกิดผลกระทบ มันจะฟื้นฟูยังไง?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "ปัญหาในทางกฎหมาย",
        youtubeId: "Ggoa_RPrVzs",
        start: 77,
        end: 161,
        // The speaker's own question.
        stop: { kind: "question", prompt: "หาวิธีการอย่างไร เพื่อให้ประชาชนมีชีวิตอยู่ในสิ่งแวดล้อมที่ปลอดภัย?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "มีชีวิตอยู่ในสิ่งแวดล้อมที่ปลอดภัย", youtubeId: "Ggoa_RPrVzs", start: 168, end: 299, stop: null },
    ],
  },
  {
    id: "local-government",
    title: "ชุมชนเองก็ต้องไปคุยกับท้องถิ่น",
    parts: [
      {
        title: "ท้องถิ่นสามารถสั่งให้หยุดหรือว่าแก้ไขได้ตามกฎหมาย",
        youtubeId: "nbzPhiK_Jdg",
        end: 91,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ท้องถิ่นของเรา เข้มงวดไหม ให้ความสำคัญกับชุมชนมากน้อยแค่ไหน?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "ถ้าท้องถิ่นไม่ได้ ก็อาจจะต้องไประดับจังหวัดหรือว่าเข้าส่วนกลาง", youtubeId: "nbzPhiK_Jdg", start: 98, end: 153, stop: null },
    ],
  },
  {
    id: "community-tools",
    title: "ไม่ใช่การผลักภาระเหล่านี้มาอยู่ที่ภาคประชาชนอย่างเดียว",
    parts: [
      {
        title: "ชุมชนจะแบกรับพวกนี้ได้ไหม",
        youtubeId: "Krm9fcvAsuU",
        end: 42,
        // The speaker's own question.
        stop: { kind: "question", prompt: "ต้นทุนมันสูงไหม และชุมชนจะแบกรับพวกนี้ได้ไหม", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "ภารกิจหลักคือรัฐต้องดูแลด้วย", youtubeId: "Krm9fcvAsuU", start: 49, end: 136, stop: null },
    ],
  },
  // EnLAW Q&A answers (Sun 6 Dec 2026), on Google Drive: the YouTube upload cap blocked them.
  {
    id: "enlaw-toxic-floods-and-climate-risk",
    title: "นอกจากปัญหาสารปนเปื้อนในน้ำแล้ว ยังมีปัญหาอื่นที่เกี่ยวข้องกับน้ำไหม",
    thumbnail: "/elemental/lessons/enlaw-toxic-floods-and-climate-risk.jpg",
    parts: [{ title: "นอกจากปัญหาสารปนเปื้อนในน้ำแล้ว ยังมีปัญหาอื่นที่เกี่ยวข้องกับน้ำไหม", driveId: "1W-eHDbyGRi3-rNqYlm-x0aggur55lcmB", stop: null }],
  },
  {
    id: "enlaw-remote-communities-reaching-state",
    title: "สถานที่ที่ไม่มีโซเชียล ไม่มีหน่วยงานรัฐ รัฐบาลจะรับรู้ผลกระทบนี้ยังไง",
    thumbnail: "/elemental/lessons/enlaw-remote-communities-reaching-state.jpg",
    parts: [{ title: "สถานที่ที่ไม่มีโซเชียล ไม่มีหน่วยงานรัฐ รัฐบาลจะรับรู้ผลกระทบนี้ยังไง", driveId: "1OiCK58Bx2-lo1Wkhm-FnqG_sInitMgPD", stop: null }],
  },
  {
    id: "enlaw-flood-retention-farmers-around-bangkok",
    title: "ปัญหาเกี่ยวกับเกษตรกรในพื้นที่รับน้ำรอบกรุงเทพ เช่น อยุธยาและนครนายก",
    thumbnail: "/elemental/lessons/enlaw-flood-retention-farmers-around-bangkok.jpg",
    parts: [{ title: "ปัญหาเกี่ยวกับเกษตรกรในพื้นที่รับน้ำรอบกรุงเทพ เช่น อยุธยาและนครนายก", driveId: "1xHs7yUAZcVvtThXHlUYElq6tIOQmY4jp", stop: null }],
  },
  {
    id: "enlaw-most-urgent-water-pollution-cases",
    title: "เรื่องน้ำมีปัญหาเยอะมาก อยากให้เลือกมาหนึ่งปัญหาที่อิมแพคที่สุดตอนนี้",
    thumbnail: "/elemental/lessons/enlaw-most-urgent-water-pollution-cases.jpg",
    parts: [{ title: "เรื่องน้ำมีปัญหาเยอะมาก อยากให้เลือกมาหนึ่งปัญหาที่อิมแพคที่สุดตอนนี้", driveId: "1LVuj-MV8GsYLvyTPLCDGa9Uz9FpKM7gF", stop: null }],
  },
  {
    id: "enlaw-pollution-map-app-for-action",
    title: "เปิดแอปเป็นแมป ทำยังไงให้เรื่องมันใหญ่จนหน่วยงานที่เกี่ยวข้องต้องมาแก้",
    thumbnail: "/elemental/lessons/enlaw-pollution-map-app-for-action.jpg",
    parts: [{ title: "เปิดแอปเป็นแมป ทำยังไงให้เรื่องมันใหญ่จนหน่วยงานที่เกี่ยวข้องต้องมาแก้", driveId: "19xGoboUrZ_L8OQNJz3V4yub0wHJlqV-b", stop: null }],
  },
  {
    id: "enlaw-clean-water-access-low-income",
    title: "บ้านที่ไม่ค่อยมีเงินเขาจะหาน้ำที่มันสะอาดที่ไหน",
    thumbnail: "/elemental/lessons/enlaw-clean-water-access-low-income.jpg",
    parts: [{ title: "บ้านที่ไม่ค่อยมีเงินเขาจะหาน้ำที่มันสะอาดที่ไหน", driveId: "1Dpv_n1TZweO-TA93fda45H5wUCxttBQP", stop: null }],
  },
  {
    id: "enlaw-loose-laws-and-youth-voice",
    title: "ความล้มเหลวของรัฐบาลหรือเปล่าที่กฎหมายหละหลวม คนตัวเล็กๆ ช่วยอะไรได้",
    thumbnail: "/elemental/lessons/enlaw-loose-laws-and-youth-voice.jpg",
    parts: [{ title: "ความล้มเหลวของรัฐบาลหรือเปล่าที่กฎหมายหละหลวม คนตัวเล็กๆ ช่วยอะไรได้", driveId: "1dBccW_e_8BnOEtXQABbUnFDy8-xufAfR", stop: null }],
  },
  {
    id: "enlaw-accessing-ngo-university-water-data",
    title: "ข้อมูลของภาคเอกชนอื่นๆ เราสามารถเข้าถึงได้ไหม ต้องไปขอจากส่วนไหน",
    thumbnail: "/elemental/lessons/enlaw-accessing-ngo-university-water-data.jpg",
    parts: [{ title: "ข้อมูลของภาคเอกชนอื่นๆ เราสามารถเข้าถึงได้ไหม ต้องไปขอจากส่วนไหน", driveId: "1-iHOp5s1MhFShPPqxmDfVBIMCoEo9m6c", stop: null }],
  },
  // The สภาลมหายใจเชียงใหม่ talk (ปริศนา พรหมมา), Sun 6 Dec 2026, 16:30. Lesson 1 is on YouTube, the rest on Google Drive, one file per part.
  {
    id: "smoke-sources",
    title: "แหล่งกำเนิดใหญ่ของเชียงใหม่",
    parts: [
      {
        title: "การเผาในที่โล่งในพื้นที่เกษตรและป่าไม้",
        youtubeId: "gjw_NmapFd4", end: 150,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "อะไรบ้างที่ใช้ไฟได้ อะไรที่ใช้ไม่ได้?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "แหล่งที่สองของเชียงใหม่ก็คือภาคเมือง",
        youtubeId: "gjw_NmapFd4", start: 157, end: 205,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ช่วงที่อากาศปิด ทำไมแหล่งกำเนิดในภาคเมืองถึงไม่สามารถลอยขึ้นไปข้างบนได้?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "แหล่งที่สามของเชียงใหม่เป็นข้ามแดน", youtubeId: "gjw_NmapFd4", start: 212, end: 298, stop: null },
    ],
  },
  {
    id: "fire-data",
    title: "เราต้องมาแยกแยะและจัดระเบียบ",
    thumbnail: "/elemental/lessons/fire-data.jpg",
    parts: [
      {
        title: "เอาข้อมูลหลายๆ ตัวมาอยู่ในแอปพลิเคชันจองเผา",
        driveId: "1SvMUK6KX8f9TgEPivAZDUTi1CsDBXoZ7",
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ถ้าลักลอบจุดกันคืนตีหนึ่งตีสอง ทำไมความเสียหายมันถึงเยอะมากกว่า?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "เปลี่ยนตัวชี้วัด จากใช้จุดความร้อน ใช้ดาวเทียม มาเป็นพื้นที่เผาไหม้แทน", driveId: "1Ps29Sif1K43npLKTG7thuFsMDT9tWNag", stop: null },
    ],
  },
  {
    id: "highland-corn",
    title: "ที่ยังมีปัญหาอยู่คือข้าวโพด",
    thumbnail: "/elemental/lessons/highland-corn.jpg",
    parts: [
      {
        title: "แต่ที่เหลือเนี่ย คือลำต้นที่มันอยู่ที่แปลง",
        driveId: "19mIsd741WmZLVmBAej5XTpxe_5FVztOd",
        // The speaker's own question.
        stop: { kind: "question", prompt: "นอกจากใช้ไฟ มันจะมีวิธีการอื่นไหม?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "การพัฒนาระบบน้ำยากมากในพื้นที่ที่กฎหมายมันทับอยู่",
        driveId: "1YWdLwwUmqYZdkwh6ea6WV3iDSp4ZavuS",
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "เวลาที่จะเปลี่ยนจากเกษตรข้าวโพด ไปเป็นเกษตรไม่ใช้ไฟ มันต้องมีอะไร?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "เชียงใหม่เคยมีประสบการณ์โมเดลแม่แจ่ม", driveId: "1IuGcPoz01BKTTIyUDgQnXRrmSW06GD_A", stop: null },
    ],
  },
  {
    id: "fire-app-mapping",
    title: "เราใช้แอปพลิเคชันไฟดี มาตั้งแต่ปี 64",
    thumbnail: "/elemental/lessons/fire-app-mapping.jpg",
    parts: [
      {
        title: "กระบวนการที่ได้มาซึ่งแผน",
        driveId: "1I0TJXh6pcH5_It5E4tn5SMJBRQy0utpX",
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "กระบวนการที่ได้มาซึ่งแผน ใครเป็นผู้รวบรวม ใครลงระบบไฟดี แล้วใครเป็นคนอนุมัติ?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "ต้องมาทำแผนด้วยกัน ป่าไม้กับชาวบ้าน", driveId: "131IpjS7FwMbHc9H0irrmR59k0Jk35RHY", stop: null },
    ],
  },
  {
    id: "incentives-not-bans",
    title: "ห้ามอย่างเดียว ถ้าเราไม่เข้าใจแรงจูงใจเขา",
    thumbnail: "/elemental/lessons/incentives-not-bans.jpg",
    parts: [
      {
        title: "ให้คุณให้โทษ มาตรการทางเศรษฐศาสตร์",
        driveId: "14ApuO_MtIgErNkUzSUJo0kGHjG9TcyPB",
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ถ้ายังมีคนดื้อในหมู่บ้าน นอกจากบังคับอย่างเดียว เราใช้มาตรการอะไรเข้าไปจัดการได้บ้าง?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "ไฟที่มันเกิดซ้ำๆ อยู่จุดแต่ละจุด มันเพราะอะไร", driveId: "1iD7H4iRwwqnbQrV2M34g820gNVJ9qC5a", stop: null },
    ],
  },
  {
    id: "forest-funding",
    title: "กลไกทางการเงินที่จะให้ชุมชนเขาได้มีกองทุน",
    thumbnail: "/elemental/lessons/forest-funding.jpg",
    parts: [
      {
        title: "กลไกการเงินในแบบที่เรียกว่า Carbon Credit",
        driveId: "1fX1ySgFFGaEAOBkeOppINUxLEuO4q7Ue",
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ถ้าชุมชนมาเข้าโครงการ Carbon Credit เกณฑ์ที่จะได้งบคืออะไร?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "เป็นการฟอกเขียวให้ภาคเอกชนหรือเปล่า",
        driveId: "1f7fDlwP-pUgTUkWRt8u8By6XKt28FcZm",
        // The speaker's own question.
        stop: { kind: "question", prompt: "มันเป็นการฟอกเขียวให้ภาคเอกชนหรือเปล่า?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "แนวคิดเรื่องแทนคุณนิเวศ", driveId: "1KOYsG2DUWXh0GKDpdUkf6S8cOhoZTvwG", stop: null },
    ],
  },
  {
    id: "fire-volunteers",
    title: "อาสาสมัครดูแลไฟป่าจิตอาสา",
    thumbnail: "/elemental/lessons/fire-volunteers.jpg",
    parts: [
      {
        title: "ส่วนใหญ่ก็จะนำโดยผู้ใหญ่บ้าน",
        driveId: "1UFNWDOV3DaPUf936FKHwWCvhzPmElR4r",
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ในบ้านที่เข้มแข็งอย่างบ้านม้งดอยปุย เขาจัดเวรดูแลไฟป่ากันยังไง?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "เพราะอายุเยอะเขาก็จะมีโรคประจำตัว",
        driveId: "17IlTGeIqYeiaFe4Qs7QkhM1YYu_cy68N",
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "การทำประกันให้อาสาสมัครดูแลไฟ ยังติดเงื่อนไขหรือมีปัญหาอะไรบ้าง?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "ตั้งงบประมาณอุดหนุนไปที่ชุดอาสาสมัครระดับหมู่บ้าน", driveId: "1BDCyjMN31oEZ2jFoOqrj1Se9UUp_tgbO", stop: null },
    ],
  },
  {
    id: "cross-border",
    title: "ทำงานกับฝั่งพม่าและลาวซึ่งมีควันข้ามแดน",
    thumbnail: "/elemental/lessons/cross-border.jpg",
    parts: [
      {
        title: "ปฏิบัติการสร้างการเปลี่ยนแปลงนี้ยากมาก",
        driveId: "1CB9e65Tw6NWOWwEboPLZmtVqH6w48OjR",
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ทำไมโครงการรัฐต่อรัฐกับฝั่งพม่าและลาว ถึงยังทำได้แค่สนับสนุนข้อมูล?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "ทำแนวกันไฟสองแผ่นดิน", driveId: "1i6U0dxXvyXLuGn_Sa3F7ayGU2fuJCud5", stop: null },
    ],
  },
  {
    id: "hotspot-kpis",
    title: "ต้องไม่มีจุดความร้อน เป็นหมู่บ้านปลอดการเผา",
    thumbnail: "/elemental/lessons/hotspot-kpis.jpg",
    parts: [
      {
        title: "การสนับสนุนเป็นหมู่บ้านปลอดการเผาแบบนั้น",
        driveId: "1LbWgo48cRMPNuotQEsrdIlHRBaiIHQ6X",
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ถ้าใช้เกณฑ์ต้องไม่มีจุดความร้อน หมู่บ้านแบบไหนที่ได้?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "ต่อให้หลบจุดความร้อนได้ ข้อมูลพื้นที่เผาไหม้มันจะปรากฏ",
        driveId: "1TmlnObyAWHfxxGQHGYe_yNAJLOmK6YOz",
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ทำไมใช้ข้อมูลจุดความร้อนอย่างเดียวถึงไม่พอ?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "จะไม่ไปดูว่าเขาทำจริงหรือไม่ทำจริง แต่จะเอาเกณฑ์ความสำเร็จมาวัดเลย", driveId: "1f7ltGaD6YAFLUt1p98hJDQnIOtQNKmZ2", stop: null },
    ],
  },
  {
    id: "air-data-tools",
    title: "ดูข้อมูลดาวเทียม จุดความร้อน ค่าคุณภาพอากาศ พื้นที่เผาไหม้",
    thumbnail: "/elemental/lessons/air-data-tools.jpg",
    parts: [
      {
        title: "ดูข้อมูลดาวเทียม จุดความร้อน ค่าคุณภาพอากาศ พื้นที่เผาไหม้",
        driveId: "1codToLSMB6bT-RKaofNkhviV6Fjm83Kg",
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ในเว็บไซต์ War Room ชุมชน เราเข้าไปดูข้อมูลอะไรย้อนหลังได้บ้าง?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "แหล่งข้อมูลขนาดใหญ่ ที่เขาจะเอามาใช้วางแผนและวัดผล",
        driveId: "1MnPfVodVSYAZqbtrmKLdNvUgpMsTxboU",
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "แอปพวกนี้รวมข้อมูลอะไรบ้าง ที่เอามาใช้วางแผนและวัดผล?", placeholder: "พิมพ์คำตอบ" },
      },
    ],
  },
  // The โฮงเฮียนแม่น้ำของ (The Mekong School) Q&A with มาลี พัฒนประสิทธิ์พร, Mon 7 Dec 2026, 10:00. All on YouTube.
  {
    id: "citizen-science-mekong",
    title: "ทำไมพวกเราต้องตรวจวัดคุณภาพน้ำเองด้วย",
    parts: [
      {
        title: "หน้าแล้งแต่น้ำมันยังแดง ขุ่นแดงมาถึงแม่น้ำโขง",
        youtubeId: "8gB-RGDEfGg",
        end: 136,
        // The speaker's own question.
        stop: { kind: "question", prompt: "ทำไมพวกเราต้องตรวจวัดคุณภาพน้ำเองด้วย?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "ทำไมพวกเราต้องตรวจวัดคุณภาพน้ำเองด้วย",
        youtubeId: "8gB-RGDEfGg",
        start: 143,
        end: 225,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "การติดตามแค่เดือนเดียวหรือปีเดียว ทำไมมันยังไม่เห็นแนวโน้ม?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "วิทยาศาสตร์พลเมือง ต้องทำสม่ำเสมอให้เห็นแนวโน้ม", youtubeId: "8gB-RGDEfGg", start: 232, end: 282, stop: null },
    ],
  },
  {
    id: "field-testing-and-fixes",
    title: "ถ้าเหมืองมันไม่ปิดไป มันก็ยังไหลมา",
    parts: [
      {
        title: "ใช้เครื่องมือสนามคัดกรอง ไม่ได้ส่งน้ำทุกชุดเข้าห้องแล็บ",
        youtubeId: "BKr2wVh2O-o",
        end: 85,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ถ้าข้อมูลตรวจน้ำไม่ได้นำไปให้ชาวบ้านรู้เพราะกลัวตื่นตระหนก ชาวบ้านจะปรับตัวอย่างไร?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "รัฐฉานเป็นต้นกำเนิดน้ำกก และข้อมูลน้ำบาดาลที่ไม่ได้บอกชาวบ้าน",
        youtubeId: "BKr2wVh2O-o",
        start: 92,
        end: 157,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ถ้าทำฝายดักตะกอน แล้วไอ้ตะกอนที่เก็บแล้วมันสะสม เดี๋ยวจะไปทิ้งที่ไหนอย่างไรต่อ?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "ฝายดักตะกอนกับแหล่งผลิตมลพิษที่มาจากเหมืองข้างบน", youtubeId: "BKr2wVh2O-o", start: 164, end: 262, stop: null },
    ],
  },
  {
    id: "toxins-food-chain-and-life",
    title: "มันเข้ามาสู่ห่วงโซ่ของอาหารแล้ว",
    parts: [
      {
        title: "อาชีพชาวประมงจะหายไป และสารพิษเข้าสู่ห่วงโซ่อาหาร",
        youtubeId: "b1ft4jxKvFE",
        end: 112,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ไม่ได้ปนเปื้อนทั้งเชียงราย แต่พอผู้บริโภคได้ยินว่าข้าวและพืชผักจากเชียงราย จะเกิดอะไรขึ้น?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "ข้าวและพืชผักจากเชียงรายก็เกิดการเหมารวม",
        youtubeId: "b1ft4jxKvFE",
        start: 119,
        end: 194,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "คนธรรมดาอย่างเราอยากเอาน้ำไปตรวจจะไปตรวจที่ไหน และน้ำเราปลอดภัยไหม?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "ความหวาดระแวงในชีวิตประจำวัน และโรงเรียน 370 ชีวิต", youtubeId: "b1ft4jxKvFE", start: 201, end: 292, stop: null },
    ],
  },
  {
    id: "arsenic-science-and-watersheds",
    title: "จากความตื่นตระหนก เป็นความเข้าใจ และไปสู่ความตระหนัก",
    parts: [
      {
        title: "ธรรมชาติของสารหนู มันจะอยู่ข้างล่าง ไม่ได้อยู่ข้างบน",
        youtubeId: "5-ZizUq5ZbA",
        end: 118,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "เราทำอย่างไรให้เห็นว่า ภูมิศาสตร์แต่ละที่มันไม่เหมือนกัน?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "คนไม่ค่อยเข้าใจภูมิศาสตร์ที่อยู่ใกล้บ้าน",
        youtubeId: "5-ZizUq5ZbA",
        start: 125,
        end: 218,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ทำไมเราต้องทำ database ขึ้นมาในการตรวจวัด หรือทำไมเราต้องคัดกรองก่อน?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "ทำไมเราต้องทำ database ขึ้นมาในการตรวจวัด", youtubeId: "5-ZizUq5ZbA", start: 225, end: 282, stop: null },
    ],
  },
  {
    id: "test-kits-filters-village-water",
    title: "เครื่องกรองกับชุดตรวจน้ำ เครื่องมือ 2 ขาที่ต้องไปด้วยกัน",
    parts: [
      {
        title: "เครื่องกรองกับเครื่องวัดคุณภาพน้ำ เป็นเครื่องมือ 2 ขา",
        youtubeId: "IoPZkgKfRZM",
        end: 91,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "พอเราตรวจคุณภาพน้ำแล้วไม่มี หมายความว่าไม่ต้องตรวจแล้วใช่ไหม?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "นึกถึงภาพตอนโควิด ชุดตรวจวัดคุณภาพน้ำก็สำคัญ",
        youtubeId: "IoPZkgKfRZM",
        start: 98,
        end: 165,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "ระบบประปาชุมชนที่เทศบาลหรือ อบจ. สร้างเสร็จแล้วส่งมอบให้ชุมชน ดูแลกันอย่างไร?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "ภาพความเข้าใจของระบบประปาของชุมชน", youtubeId: "IoPZkgKfRZM", start: 172, end: 260, stop: null },
    ],
  },
  {
    id: "air-arsenic-green-paradox",
    title: "พลังงานสีเขียวที่ไม่สะอาดจริง และสารพิษที่กลับมาถึงเรา",
    parts: [
      {
        title: "ปัญหาหมอกควันข้ามแดน และเขาพบสารหนูในอากาศด้วย",
        youtubeId: "JkuoslkO4O4",
        end: 96,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "พลังงานสะอาด พลังงานสีเขียว อย่าง EV หรือ solar cell เกี่ยวข้องกับการสร้างเหมืองมากขึ้นอย่างไร?", placeholder: "พิมพ์คำตอบ" },
      },
      {
        title: "พลังงานสะอาด พลังงานสีเขียว กับพื้นที่ sacrifice zone",
        youtubeId: "JkuoslkO4O4",
        start: 103,
        end: 176,
        // [TH-REVIEW] the speaker's words, turned into a question.
        stop: { kind: "question", prompt: "เราจะทำอย่างไร ในขณะเดียวกันเราเรียนรู้ติดตามแก้ปัญหา เสร็จแล้วเราก็ไม่ไปจมอยู่กับมัน?", placeholder: "พิมพ์คำตอบ" },
      },
      { title: "การคิดในเชิง project-based แก้ปัญหาในด้านบวกสร้างสรรค์", youtubeId: "JkuoslkO4O4", start: 183, end: 285, stop: null },
    ],
  },
];

/** A section of the lesson list: the workshop its lessons were cut from. */
export interface LessonGroup {
  /** When and title exactly as the guidebook's WORKSHOPS has them (lib/hackathon/elemental/guidebook.ts). */
  when: string;
  title: string;
  lessonIds: readonly string[];
  /** A YouTube playlist of the Shorts cut from the same talk, linked under the section heading. */
  shortsPlaylist?: string;
}

/** A YouTube playlist link, as a group's shortsPlaylist must be. */
export const YOUTUBE_PLAYLIST_PATTERN = /^https:\/\/www\.youtube\.com\/playlist\?list=[A-Za-z0-9_-]+$/;

/**
 * The list's sections, one per workshop. Lessons keep LESSONS' order inside a
 * section; a lesson in no group shows after them with no heading.
 */
export const LESSON_GROUPS: readonly LessonGroup[] = [
  {
    when: "ส. 5 ธ.ค. · 10:00",
    title: "สัมภาษณ์ และหากลุ่มลูกค้า",
    lessonIds: ["system-map", "three-circles", "mom-test", "people-to-ideas", "test-before-build", "six-steps"],
  },
  {
    when: "ส. 5 ธ.ค. · 19:00",
    title: "สร้างผลงาน ทำเว็บแอป",
    lessonIds: ["tablet-storyboard", "install-seedstack", "make-it-yours"],
  },
  {
    when: "อา. 6 ธ.ค. · 10:30",
    title: "ทอล์กพิเศษจาก EnLAW",
    lessonIds: ["klity", "connected-rivers", "pollution-evidence", "after-the-lawsuit", "local-government", "community-tools", "enlaw-toxic-floods-and-climate-risk", "enlaw-remote-communities-reaching-state", "enlaw-flood-retention-farmers-around-bangkok", "enlaw-most-urgent-water-pollution-cases", "enlaw-pollution-map-app-for-action", "enlaw-clean-water-access-low-income", "enlaw-loose-laws-and-youth-voice", "enlaw-accessing-ngo-university-water-data"],
    // 3 Shorts cut from the same talk (Unlisted, Passion Seed channel).
    shortsPlaylist: "https://www.youtube.com/playlist?list=PLXdUB0PsbHN8",
  },
  {
    when: "อา. 6 ธ.ค. · 16:30",
    title: "ทอล์กพิเศษจากสภาลมหายใจเชียงใหม่",
    lessonIds: ["smoke-sources", "fire-data", "highland-corn", "fire-app-mapping", "incentives-not-bans", "forest-funding", "fire-volunteers", "cross-border", "hotspot-kpis", "air-data-tools"],
  },
  {
    when: "จ. 7 ธ.ค. · 10:00",
    title: "Q&A กับโฮงเฮียนแม่น้ำของ",
    lessonIds: ["citizen-science-mekong", "field-testing-and-fixes", "toxins-food-chain-and-life", "arsenic-science-and-watersheds", "test-kits-filters-village-water", "air-arsenic-green-paradox"],
    // 6 Shorts cut from the same Q&A (Unlisted, Passion Seed channel).
    shortsPlaylist: "https://www.youtube.com/playlist?list=PLRfaUSK9VzYI",
  },
];

/** The lesson with this id (trimmed, lowercased like SQL), or null. */
export function getLesson(id: unknown, lessons: readonly Lesson[] = LESSONS): Lesson | null {
  if (typeof id !== "string") return null;
  const key = id.trim().toLowerCase();
  return lessons.find((l) => l.id === key) ?? null;
}

/** True when `part` is the lesson's last part: saving it finishes the lesson. */
export function isFinalPart(lesson: Lesson, part: number): boolean {
  return part === lesson.parts.length - 1;
}

/** Why the lessons are not valid, one line each; empty when they are. */
export function lessonProblems(lessons: readonly Lesson[] = LESSONS): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const [i, lesson] of lessons.entries()) {
    const at = `lesson ${i} (${lesson.id})`;
    if (!LESSON_ID_PATTERN.test(lesson.id)) problems.push(`${at}: id must match ${LESSON_ID_PATTERN}`);
    if (seen.has(lesson.id)) problems.push(`${at}: id is not unique`);
    seen.add(lesson.id);
    if (!lesson.title.trim()) problems.push(`${at}: title is empty`);
    if (lesson.thumbnail !== undefined && !LESSON_THUMBNAIL_PATTERN.test(lesson.thumbnail)) {
      problems.push(`${at}: thumbnail must be a .jpg path under /elemental/lessons/`);
    }
    if (lesson.parts.length < 1) problems.push(`${at}: has no parts`);
    if (lesson.parts.length > LESSON_PARTS_MAX) problems.push(`${at}: more than ${LESSON_PARTS_MAX} parts`);
    lesson.parts.forEach((part, p) => {
      const where = `${at} part ${p}`;
      const last = p === lesson.parts.length - 1;
      if (!part.title.trim()) problems.push(`${where}: title is empty`);
      if (part.youtubeId != null && !YOUTUBE_ID_PATTERN.test(part.youtubeId)) {
        problems.push(`${where}: youtubeId is not a YouTube id`);
      }
      if (part.driveId !== undefined) {
        if (!DRIVE_ID_PATTERN.test(part.driveId)) problems.push(`${where}: driveId is not a Drive file id`);
        if (part.youtubeId != null) problems.push(`${where}: has both youtubeId and driveId`);
        if (part.start !== undefined || part.end !== undefined) problems.push(`${where}: a Drive part has no start or end`);
      }
      for (const key of ["start", "end"] as const) {
        const v = part[key];
        if (v !== undefined && (!Number.isInteger(v) || v < 0)) problems.push(`${where}: ${key} must be whole seconds`);
      }
      if (part.end !== undefined && part.end <= (part.start ?? 0)) problems.push(`${where}: end must come after start`);
      if (!part.stop) {
        if (!last) problems.push(`${where}: every part but the last needs a stop`);
        return;
      }
      if (!part.stop.prompt.trim()) problems.push(`${where}: stop prompt is empty`);
      if (part.stop.kind === "choice") {
        const ids = part.stop.options.map((o) => o.id);
        if (ids.length < 2) problems.push(`${where}: a choice needs at least 2 options`);
        if (new Set(ids).size !== ids.length) problems.push(`${where}: option ids are not unique`);
        for (const o of part.stop.options) {
          if (!CHOICE_ID_PATTERN.test(o.id)) problems.push(`${where}: option id must match ${CHOICE_ID_PATTERN}`);
          if (!o.label.trim()) problems.push(`${where}: option label is empty`);
        }
      } else if (part.stop.kind !== "question" && part.stop.kind !== "do_it_now") {
        problems.push(`${where}: unknown stop kind`);
      }
    });
  }
  return problems;
}

export type AnswerCheck =
  | { ok: true; answer: string | null; stop: LessonStop | null }
  | { ok: false; error: "bad_part" | "bad_answer" };

/**
 * The answer to save for a part, or why it cannot be saved. A part with a
 * stop needs an answer (trimmed, at most LESSON_ANSWER_MAX characters; a
 * choice must be one of its option ids). The last part without a stop takes
 * no answer: saving it only finishes the lesson.
 */
export function checkAnswer(lesson: Lesson, part: unknown, raw: unknown): AnswerCheck {
  if (typeof part !== "number" || !Number.isInteger(part) || part < 0 || part >= lesson.parts.length) {
    return { ok: false, error: "bad_part" };
  }
  const stop = lesson.parts[part].stop;
  if (raw !== null && raw !== undefined && typeof raw !== "string") return { ok: false, error: "bad_answer" };
  const answer = typeof raw === "string" ? raw.trim() : "";
  if (!stop) return answer ? { ok: false, error: "bad_answer" } : { ok: true, answer: null, stop };
  if (!answer || Array.from(answer).length > LESSON_ANSWER_MAX) return { ok: false, error: "bad_answer" };
  if (stop.kind === "choice" && !stop.options.some((o) => o.id === answer)) return { ok: false, error: "bad_answer" };
  return { ok: true, answer, stop };
}

/**
 * The first part the student cannot pass yet: the first one whose stop is
 * unanswered, or the last part once every stop before it is answered.
 * Parts up to and including it are open; later ones are locked.
 */
export function currentPart(lesson: Lesson, answered: Iterable<number>): number {
  const done = new Set(answered);
  for (let p = 0; p < lesson.parts.length - 1; p++) {
    if (!done.has(p)) return p;
  }
  return lesson.parts.length - 1;
}

/** Whether a part is open to watch and answer: every stop before it is answered. */
export function isPartOpen(lesson: Lesson, part: number, answered: Iterable<number>): boolean {
  return part >= 0 && part < lesson.parts.length && part <= currentPart(lesson, answered);
}

/** A do-it-now answer as its canvas note: the lesson's title, then the answer. */
export function lessonNoteText(lesson: Lesson, answer: string): string {
  return `${lesson.title}\n${answer}`;
}

/**
 * The lessons route (/hackathon/island/learn) was off for opening night while
 * the clips were placeholders (founder decision 2026-11-30). It still answers
 * 404 unless ELEMENTAL_LESSONS=on on the server, and saving an answer is
 * refused too, so the real lessons go live when that flag is set.
 */
export function lessonsOpen(env: Record<string, string | undefined> = process.env): boolean {
  return env.ELEMENTAL_LESSONS?.trim().toLowerCase() === "on";
}
