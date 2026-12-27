import { ELEMENT_DETAILS, OWNER_CDN, type ElementDetail } from "./challenges";
import { ELEMENT_CHAPTERS, TEASER_MEDIA, type ElementChapter, type ElementKey } from "./media";

/**
 * The problem board on /hackathon/elemental/problems: every problem a team can
 * pick, one column per element, like the challenge board of a CTF.
 *
 * Each column starts with our own starter problem (ELEMENT_DETAILS). Then one
 * tile for each problem owner (เจ้าของโจทย์): an organisation or person who
 * works on the problem and agreed to put their name to it. Big invited them
 * on 2026-11-25 (company-brain private/hackathon-ops/voices-and-speakers.md);
 * the email promised their name as the element's problem owner on the
 * Elemental page.
 *
 * An element with no confirmed owner shows one locked tile until one says yes.
 *
 * To unlock a tile, add an entry to OWNER_PROBLEMS, only when all of these are
 * true:
 * - The owner said yes in writing, and the brain's voices page says so.
 * - Their name, role and problem are in their own words. Never write them for
 *   them, and never name or accuse a company (the hackathon's rule 1).
 * - A clip is used only with written permission, and served from the CDN
 *   folder OWNER_CDN (Backblaze B2, a content hash in each file name).
 * - No student, child or face of a minor in anything shown.
 *
 * The title, body and ask are the owner's own words from their clip,
 * shortened, never reworded into ours.
 */
export interface OwnerProblem {
  element: ElementKey;
  /** Lowercase letters, digits and _ only: it goes in the link (#water:enlaw) and the funnel. */
  id: string;
  /** The name, as they asked to be credited. */
  ownerTh: string;
  ownerRoleTh?: string;
  /** Their own public page (https). */
  ownerUrl?: string;
  /** The problem in one line, in their words. */
  titleTh: string;
  /** What they told us about it. */
  bodyTh: string;
  /** What they'd like teams to think about, if they said. */
  askTh?: string;
  /** A vertical clip, with written permission. */
  clip?: { src: string; poster?: string };
  /** Their square photo (https), with their permission. */
  photo?: string;
  /**
   * Someone else's clip about the problem (a news outlet), used with their
   * permission. The tile and panel say "clip from", not "problem owner".
   */
  newsClip?: true;
  /** Who confirmed, and when (YYYY-MM-DD). Not shown; it's the paper trail. */
  confirmed: { by: string; on: string };
  /** Sample tiles for preview links only. Never in OWNER_PROBLEMS. */
  demo?: true;
}

const aetherOwner = ELEMENT_DETAILS.aether.owner;
const airOwner = ELEMENT_DETAILS.air.owner;
const earthNews = ELEMENT_DETAILS.earth.newsClip;

/**
 * Problem owners who said yes, in board order within each element. Big,
 * 2026-12-04: "it's all ok", for every owner below and their latest clip.
 * Status and permissions: company-brain private/hackathon-ops
 * sponsors-and-speakers.md and voices-and-speakers.md (PRs #178, #188, #189).
 */
export const OWNER_PROBLEMS: readonly OwnerProblem[] = [
  {
    element: "aether",
    id: "panthipa",
    // Name and title as she sent them, 2026-11-30 (same as the Aether panel).
    ownerTh: aetherOwner?.name ?? "พันธุ์ทิพา สุขสิริสรณ์ (พา)",
    ownerRoleTh: aetherOwner?.detailTh,
    titleTh: "AI ช่วยให้เราสะดวกขึ้น แต่ก็มีต้นทุนที่เราต้องเสียไป",
    bodyTh:
      "ทุกวันนี้ AI เข้ามามีบทบาทกับเรามากขึ้น ช่วยให้เราเข้าถึงข้อมูลได้สะดวกขึ้น แต่ก็มีต้นทุนที่เราต้องเสียไป เช่น สมาธิ การคิดเชิงลึก การมีสัมพันธ์กับผู้อื่น รวมถึงอคติจากข้อมูลและจาก AI ด้วย และทั้งหมดนี้ใช้พลังงานและทรัพยากรธรรมชาติในการประมวลผล",
    askTh:
      "มาออกแบบนวัตกรรมที่ช่วยให้มนุษย์ได้คิด เข้าใจ เรียนรู้ ใช้ชีวิตในสังคมได้ดียิ่งขึ้น เพราะความก้าวหน้าของเทคโนโลยี ไม่ได้วัดกันที่ AI จะไปไกลแค่ไหน แต่วัดกันที่โลกจะดีขึ้นอย่างไร และมนุษย์จะเป็นอะไรได้อีกบ้าง",
    clip: aetherOwner?.clip,
    photo: aetherOwner?.photo,
    confirmed: { by: "Big", on: "2026-11-30" },
  },
  {
    element: "aether",
    id: "kuanruthai",
    // Big sent her clip and photo, 2026-12-05: "cut it, put in web". Thai
    // name and role as Big gave them the same day.
    ownerTh: "ดร.ขวัญฤทัย ศิริพัฒนโกศล",
    ownerRoleTh: "รองเลขาธิการ สมาคมเครือข่ายโกลบอลคอมแพ็ก",
    titleTh: "ทุกวันนี้โลกออนไลน์เหมือนสนามประลองมิจฉาชีพ",
    bodyTh:
      "เราจะเจอทั้งคนดูดเงิน ส่งลิงก์มา ส่ง QR โค้ดมา เรายังเจอคนที่หน้าเหมือนเรา แต่ไม่ใช่เรา เสียงก็เหมือน\n\nในวันนี้มิจฉาชีพมีทั้งเครื่องมือ AI มีมือถือเครื่องเดียวก็หลอกคนได้",
    askTh: "มาช่วยกันคิดนอกกรอบ สร้างนวัตกรรมเพื่อรับมือภัยไซเบอร์นี้ด้วยกัน",
    clip: { src: `${OWNER_CDN}/aether/kate-rfs-v1-web.3d6e89da.mp4`, poster: `${OWNER_CDN}/aether/kate-poster.19c8c08a.jpg` },
    photo: `${OWNER_CDN}/aether/kate-square.53456f05.jpg`,
    confirmed: { by: "Big", on: "2026-12-05" },
  },
  {
    element: "air",
    id: "udom",
    // Name and roles as Big gave them, 2026-11-30 (same as the Air panel).
    ownerTh: airOwner?.name ?? "ดร.อุดม หงส์ชาติกุล",
    ownerRoleTh: airOwner?.detailTh,
    titleTh: "ถอดรหัสฝุ่น PM2.5: มองเห็นในสิ่งที่เราอาจจะมองไม่เห็นด้วยตา",
    bodyTh:
      "อยากจะชวนน้อง ๆ มาร่วมถอดรหัส 3 เรื่องด้วยกัน\n\n1. เรื่องของฝุ่น PM2.5 มองเห็นในสิ่งที่เราอาจจะมองไม่เห็นด้วยตา เข้าใจที่มาอย่างแท้จริงของฝุ่น\n2. เปลี่ยนจุดคานงัดที่สำคัญในชีวิตประจำวันของพวกเราทุกคน\n3. เชื่อมเสียงคนรุ่นใหม่",
    askTh:
      "ทำอย่างไรให้พื้นที่รอบ ๆ ตัวเรา มีกติกาชุมชน หรือข้อตกลงอะไรบางอย่าง ที่จะลดฝุ่นอย่างยั่งยืน และทำอย่างไรให้คนรุ่นใหม่อย่างน้อง ๆ เข้ามามีส่วนร่วมกับการขับเคลื่อน",
    clip: airOwner?.clip,
    photo: airOwner?.photo,
    confirmed: { by: "Big", on: "2026-12-01" },
  },
  {
    element: "air",
    id: "waraporn",
    // Title as she typed it in the owner kit, 2026-11-30; Thai name as in the
    // brain's speakers list. Photo from her email to Big, 2026-12-01.
    ownerTh: "รศ.ดร.วราภรณ์ บุญเชียง",
    ownerRoleTh: "คณบดี คณะสาธารณสุขศาสตร์ มช.",
    titleTh: "ปิดมุ้งลวดแล้ว ฝุ่นก็ยังเข้ามาได้อยู่ดี",
    bodyTh:
      "เชียงใหม่และภาคเหนือมีปัญหาหมอกควัน PM2.5 พอฝุ่นมา ผู้ป่วยต้องรับประทานยามากขึ้น อาการกำเริบก็ต้องเรียกรถฉุกเฉินไปโรงพยาบาล\n\nส่วนใหญ่บอกว่าบ้านปิดมิดชิด ปิดมุ้งลวดแล้ว ไม่เจอฝุ่นควัน แต่จริง ๆ ฝุ่นก็ยังเข้ามาได้อยู่ดี เวลามีฝุ่นควัน อากาศในบ้านและอากาศนอกบ้านจะมีค่า PM ที่เท่ากัน บางคนคิดว่าเปิดเครื่องกรองอากาศแล้วอากาศจะดีขึ้น แต่เครื่องกรองอากาศต้องอยู่ในห้องที่ปิดมิดชิด การดูแลตัวเองจึงยังมีจุดบกพร่องอยู่",
    askTh:
      "เราจะทำอย่างไรให้ประชาชน หรือผู้ป่วย ได้เข้าใจเรื่องการดูแลตัวเองเมื่ออยู่ในภาวะฝุ่น PM2.5 ให้ดี แล้วก็ถูกต้อง",
    clip: { src: `${OWNER_CDN}/air/waraporn-rfs-v4-web.b7895982.mp4`, poster: `${OWNER_CDN}/air/waraporn-poster.53ad6ce9.jpg` },
    photo: `${OWNER_CDN}/air/waraporn-square.65106a96.jpg`,
    confirmed: { by: "Big", on: "2026-12-04" },
  },
  {
    element: "earth",
    id: "prapat",
    // Name and title from his department's staff page (Big's ask, 2026-12-04).
    ownerTh: "ผศ.ดร.ประพัทธ์ พงษ์เกียรติกุล",
    ownerRoleTh: "ภาควิชาวิศวกรรมสิ่งแวดล้อม คณะวิศวกรรมศาสตร์ มจธ.",
    titleTh: "ปัญหาการปนเปื้อนโลหะหนักในดิน",
    bodyTh:
      "โรงงานอุตสาหกรรมมีสารเคมีเยอะขึ้น ทั้งกลุ่มโลหะหนัก และสารอินทรีย์ย่อยสลายยาก ที่ตกค้างในธรรมชาติอย่างยาวนาน ดินใกล้โรงงานที่หลอมโลหะปนเปื้อนโลหะหนักไปหมดเลย และเวลาน้ำท่วมที่เก็บขยะอุตสาหกรรม ขยะก็หลุดไปตามน้ำแล้วก็ปนเปื้อนดิน\n\nเราปลูกพืช สัตว์กิน สุดท้ายมันก็จะวนกลับมาที่มนุษย์อยู่ดี",
    askTh:
      "เทคนิคอะไร หรือวิธีอะไร ที่จะจัดการดินที่ปนเปื้อนสารเคมี อยากรอฟังไอเดียจากทุก ๆ คน",
    clip: { src: `${OWNER_CDN}/earth/prapat-v2-web.1eaae289.mp4`, poster: `${OWNER_CDN}/earth/prapat-poster.78ce24e7.jpg` },
    // A still from his own clip (no photo sent), cropped square.
    photo: `${OWNER_CDN}/earth/prapat-square.f17ec2b7.jpg`,
    confirmed: { by: "Big", on: "2026-12-04" },
  },
  ...(earthNews
    ? [
        {
          element: "earth",
          id: "epigram",
          // Event use only, never social (Big, 2026-12-02). Same clip as the Earth panel.
          ownerTh: earthNews.by,
          ownerRoleTh: `“${earthNews.titleTh}” (${earthNews.dateTh}) ตัดให้สั้นลง ใช้โดยได้รับอนุญาต`,
          ownerUrl: earthNews.url,
          titleTh: earthNews.captionTh,
          bodyTh: "คลิปประกอบโจทย์ธาตุดิน จาก Epigram News",
          clip: { src: earthNews.src, poster: earthNews.poster },
          newsClip: true,
          confirmed: { by: "Big", on: "2026-12-02" },
        } satisfies OwnerProblem,
      ]
    : []),
  {
    element: "fire",
    id: "jen",
    // Angpao's cut v8 (brain PR #178); Big, 2026-12-04: "fire is dr jain,
    // already cut". Name and role as he says them in the clip; his surname
    // isn't confirmed, so it stays off this tile.
    ownerTh: "ดร.เจน",
    ownerRoleTh: "ประธาน สภาลมหายใจกรุงเทพ",
    titleTh: "ถ้าเขาไม่เผา เขาควรจะได้เงิน",
    bodyTh:
      "เรามีการเผาภาคเกษตร ได้แก่ การเผานา เผาไร่อ้อย ปีนึงประมาณ 7 ล้านไร่ เหตุผลหนึ่ง เนื่องจากมันง่าย สะดวก แล้วก็เป็นวิธีการที่มีต้นทุนที่ต่ำที่สุดอันหนึ่ง\n\nความทุกข์ก็ตกกับประชาชนที่อยู่ในพื้นที่ใกล้เคียง ก็คือจะต้องสูดควัน สูดฝุ่น ก็ไปทำให้มีปัญหาสุขภาพ มีอายุขัยที่สั้นลง",
    askTh:
      "อยากให้น้องช่วยกันดูว่า เราจะลดการเผาภาคเกษตรลงได้อย่างไร ต้องแอบบอกนิดนึงว่า ชาวนาก็เป็นอาชีพที่ยากจนมาก เพราะฉะนั้น ถ้าเขาไม่เผา เขาควรจะได้เงิน นี่คือคำตอบนะครับ ลองหาวิธีการแล้วกัน",
    clip: { src: `${OWNER_CDN}/fire/jen-v8-web.b2e666a0.mp4`, poster: `${OWNER_CDN}/fire/jen-poster.53dde629.jpg` },
    // The photo sent to Big on 2026-12-03.
    photo: `${OWNER_CDN}/fire/jen-square.18e8388a.jpg`,
    confirmed: { by: "Big", on: "2026-12-04" },
  },
  {
    element: "water",
    id: "mekong",
    // Name and title as มาลี sent them, 2026-12-04 (brain PR #188).
    // Clip v3 and "แหล่งน้ำ" (she misspoke "น้ำประปา"): her notes on v2, 2026-12-05.
    ownerTh: "มาลี พัฒนประสิทธิ์พร",
    ownerRoleTh: "กระบวนกรและผู้ประสานงาน Mekong Youth Program, สถาบันองค์ความรู้ท้องถิ่นโฮงเฮียนแม่น้ำของ",
    ownerUrl: "https://mekongschool.org/",
    titleTh: "แม่น้ำของดูสวยงาม แต่ตอนนี้มันกำลังป่วยไข้",
    bodyTh:
      "ปัญหาที่หนักที่สุดคือการปนเปื้อนโลหะหนักในแม่น้ำ เริ่มต้นจากการทำเหมืองแร่ในเขตเมียนมา ซึ่งอยู่ต้นน้ำของแม่น้ำกก แม่น้ำสาย แล้วไหลลงแม่น้ำรวก และลงน้ำของ\n\nสารพิษไม่ได้อยู่แค่ในแหล่งน้ำเท่านั้น แต่ลงไปในห่วงโซ่อาหาร ทั้งปลา ข้าว และพืชผัก แต่การตรวจน้ำไม่ใช่เรื่องที่ง่ายต่อการเข้าถึง ทั้งด้วยราคาและด้วยวิธีการ",
    askTh:
      "ชุดตรวจวัดที่ง่ายต่อการเข้าถึงสำหรับคนทั่วไป นวัตกรรมในการกรองน้ำ และทำยังไงให้คนในประเทศเรารู้สึกว่าเรื่องนี้เป็นเรื่องของคนทุกคน อาจจะดูยาก แต่พี่คิดว่าไม่เกินความสามารถของคนรุ่นใหม่",
    clip: { src: `${OWNER_CDN}/water/mekong-v3-web.dd1da212.mp4`, poster: `${OWNER_CDN}/water/mekong-poster.d08a8593.jpg` },
    // A still from her own clip (no photo sent), cropped square.
    photo: `${OWNER_CDN}/water/mekong-square.fdfc56ae.jpg`,
    confirmed: { by: "Big", on: "2026-12-04" },
  },
  {
    element: "water",
    id: "dulayachon",
    // "อนุญาตครับ" (2026-12-03): their post, credited, for the event only.
    // The words are from their post and reel, 30 Nov 2026.
    ownerTh: "ดุลยชล",
    ownerUrl: "https://www.facebook.com/watch/?v=977991975104543",
    titleTh: "ทุ่งนารับน้ำแทนเมือง เมืองก็ควรช่วยดูแลคนในทุ่งด้วย",
    bodyTh:
      "ช่วงกันยายนถึงตุลาคม กรมชลประทานผันน้ำเข้าทุ่ง หน่วงน้ำไว้ไม่ให้ท่วมกรุงเทพมหานคร พอน้ำลดก็สูบน้ำออก คืนนาให้ชาวนา 11 ทุ่งในลุ่มเจ้าพระยา รวมกันรับน้ำได้ราว 1,700 ล้านลูกบาศก์เมตร\n\nแล้วชาวนาได้อะไร? ยังไม่มีค่าชดเชยประจำ คนเช่านาจ่ายค่าเช่าทั้งปี แต่ทำนาได้จริงราว 200 วัน",
    askTh:
      "อีกไม่กี่เดือน หลายพื้นที่จะเริ่มขาดน้ำ ถ้าเก็บน้ำบางส่วนไว้ในบางทุ่ง เป็นน้ำสำรองหน้าแล้ง จะคุ้มไหม และคนที่เสียพื้นที่ทำนา ควรได้อะไรตอบแทน",
    clip: { src: `${OWNER_CDN}/water/dulayachon-v1-web.ad950c77.mp4`, poster: `${OWNER_CDN}/water/dulayachon-poster.ad7d04f3.jpg` },
    confirmed: { by: "Big", on: "2026-12-03" },
  },
];

/**
 * Two made-up owners, so a reviewer can see an unlocked tile and its panel on
 * a preview link (?demo=1). The page never shows them on passionseed.org.
 */
export const DEMO_OWNER_PROBLEMS: readonly OwnerProblem[] = [
  {
    element: "water",
    id: "demo_water",
    ownerTh: "ชื่อเจ้าของโจทย์ (ตัวอย่าง)",
    ownerRoleTh: "ตำแหน่งหรือองค์กร (ตัวอย่าง)",
    ownerUrl: "https://www.passionseed.org",
    titleTh: "ตัวอย่างโจทย์: ประโยคเดียว ในคำพูดของเจ้าของโจทย์",
    bodyTh: "ตัวอย่างเท่านั้น ยังไม่มีเจ้าของโจทย์ยืนยัน ตรงนี้จะเป็นเรื่องที่เจ้าของโจทย์เล่าเอง",
    askTh: "ตัวอย่าง: สิ่งที่เจ้าของโจทย์อยากให้ทีมคิด",
    clip: { src: TEASER_MEDIA.video9x16, poster: TEASER_MEDIA.poster9x16 },
    confirmed: { by: "demo", on: "2026-11-26" },
    demo: true,
  },
  {
    element: "aether",
    id: "demo_aether",
    ownerTh: "ชื่อเจ้าของโจทย์ (ตัวอย่าง)",
    titleTh: "ตัวอย่างโจทย์ที่ไม่มีคลิป",
    bodyTh: "ตัวอย่างเท่านั้น ยังไม่มีเจ้าของโจทย์ยืนยัน",
    confirmed: { by: "demo", on: "2026-11-26" },
    demo: true,
  },
];

export type BoardTile =
  | { kind: "starter"; key: string; element: ElementKey }
  | { kind: "owner"; key: string; element: ElementKey; problem: OwnerProblem }
  | { kind: "locked"; key: string; element: ElementKey };

export interface BoardColumn {
  chapter: ElementChapter;
  detail: ElementDetail;
  tiles: BoardTile[];
}

/** The link key of an owner's tile: "water:enlaw". A starter tile's key is the element. */
export function ownerTileKey(problem: Pick<OwnerProblem, "element" | "id">): string {
  return `${problem.element}:${problem.id}`;
}

/** One column per element, in the landing page's order: the starter, the owners, or one locked tile. */
export function buildBoard(owners: readonly OwnerProblem[]): BoardColumn[] {
  return ELEMENT_CHAPTERS.map((chapter) => {
    const mine = owners.filter((o) => o.element === chapter.key);
    const tiles: BoardTile[] = [
      { kind: "starter", key: chapter.key, element: chapter.key },
      ...mine.map((problem): BoardTile => ({ kind: "owner", key: ownerTileKey(problem), element: chapter.key, problem })),
    ];
    if (mine.length === 0) tiles.push({ kind: "locked", key: `${chapter.key}:locked`, element: chapter.key });
    return { chapter, detail: ELEMENT_DETAILS[chapter.key], tiles };
  });
}

/** How many tiles of each kind, for the legend above the board. */
export function boardCounts(columns: readonly BoardColumn[]): Record<BoardTile["kind"], number> {
  const counts: Record<BoardTile["kind"], number> = { starter: 0, owner: 0, locked: 0 };
  for (const tile of columns.flatMap((c) => c.tiles)) counts[tile.kind] += 1;
  return counts;
}
