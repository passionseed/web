import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

/**
 * The free AI coding tools page for Elemental students, split by age
 * (/hackathon/elemental/ai-tools, rendered by AiToolsGuide.tsx).
 *
 * The words are Big's approved Thai draft (approved 2026-11-30). Keep them as
 * they are: no new tools, numbers, limits or claims, and no em dashes.
 *
 * Facts checked 2026-11-30 against each tool's official terms and pricing
 * pages. RECHECK every line before 3 Dec 2026 (the hackathon opens Fri 4 Dec
 * 19:00), because free tiers change often.
 *
 * Students are mostly minors (ม.3–ม.6). A tool sits in the "everyone" group
 * only when its own terms allow under-18s; everything else is 18+ only. Each
 * tool sits in exactly one group (__tests__/ai-tools.test.ts).
 */

/** A run of text: plain, or bold, or a link to the tool's own site. */
export type Span = string | { text: string; strong?: boolean; href?: string };
export type Rich = Span[];

/** A tool's name, linked to its official site. */
export interface ToolLink {
  name: string;
  href: string;
}

export interface Tool {
  id: string;
  /** Usually one name; "Kilo Code, Cline" share a row, each with its own link. */
  links: ToolLink[];
  /** "ฟรีได้แค่ไหน" */
  free: Rich;
  /** "ใช้ทำอะไร" (the everyone group only) */
  use?: Rich;
  /** A tool in the everyone group whose own terms set a higher age (v0: 16). */
  minAge?: number;
}

export interface AgeGroup {
  id: "everyone" | "adults";
  /** The youngest age allowed, shown big: "13+", "18+". */
  minAge: 13 | 18;
  title: string;
  /** The draft heading's bracketed part, shown as a line under the title. */
  note?: string;
  tools: Tool[];
}

export const CHECKED_ON = "2026-11-30";
export const RECHECK_BY = "2026-12-03";

export const AI_TOOLS_COPY = {
  title: `เครื่องมือ AI เขียนโค้ดฟรี สำหรับ ${ELEMENTAL.edition} Hackathon`,
  rulesTitle: "ก่อนเริ่ม 3 ข้อ",
  columns: { tool: "เครื่องมือ", free: "ฟรีได้แค่ไหน", use: "ใช้ทำอะไร" },
  notRecommendedTitle: "ไม่แนะนำ",
  asOf: "ข้อมูล ณ 30 พ.ย. 2569 ของฟรีมีลิมิตและเปลี่ยนได้ตลอด เช็กหน้าราคาของแต่ละเครื่องมืออีกทีก่อนใช้",
  source: "ที่มา: หน้าเงื่อนไขการใช้งานและหน้าราคาของแต่ละเครื่องมือ (30 พ.ย. 2569)",
} as const;

export const AI_TOOLS_RULES: Rich[] = [
  [{ text: "ห้ามใส่ข้อมูลส่วนตัวของใครลงในเครื่องมือ AI", strong: true }, " โน้ตสัมภาษณ์ใส่ได้ แต่ตัดชื่อออกก่อน"],
  [{ text: "โมเดลฟรีส่วนใหญ่อาจเอาสิ่งที่เราพิมพ์ไปเทรน", strong: true }, " อย่าพิมพ์อะไรที่ไม่อยากให้คนอื่นเห็น"],
  [{ text: "บอกในพิตช์ว่าใช้เครื่องมือ AI อะไรบ้าง", strong: true }],
];

export const AGE_GROUPS: AgeGroup[] = [
  {
    id: "everyone",
    minAge: 13,
    title: "ใช้ได้ทุกคน",
    note: "อายุ 13 ปีขึ้นไป ถ้าต่ำกว่า 18 ปีต้องให้ผู้ปกครองอนุญาต",
    tools: [
      {
        id: "copilot",
        links: [{ name: "GitHub Copilot", href: "https://github.com/features/copilot" }],
        free: [
          "Copilot Free: เติมโค้ด 2,000 ครั้งต่อเดือน แชตได้นิดหน่อย หรือสมัคร ",
          { text: "GitHub Education แบบนักเรียน", strong: true, href: "https://education.github.com" },
          " ฟรี (นักเรียนมัธยมสมัครได้ ต้องมีหลักฐานว่าเป็นนักเรียน)",
        ],
        use: ["เขียนโค้ดใน VS Code ", { text: "สมัคร Education ตอนนี้เลย", strong: true }, " เพราะรออนุมัติหลายวัน"],
      },
      {
        id: "opencode",
        links: [{ name: "OpenCode", href: "https://opencode.ai" }],
        free: ["ใช้กับโมเดลฟรีได้ เช่น DeepSeek, Nemotron (ฟรีช่วงจำกัด มีลิมิต)"],
        use: ["ผู้ช่วยเขียนโค้ดในเทอร์มินัล ตัวเดียวกับที่ใช้ในค่าย SHIFT"],
      },
      {
        id: "lovable",
        links: [{ name: "Lovable", href: "https://lovable.dev" }],
        free: ["5 เครดิตต่อวัน สูงสุด 30 ต่อเดือน"],
        use: ["ทำหน้าตาแอปต้นแบบเร็วๆ"],
      },
      {
        id: "v0",
        links: [{ name: "v0 by Vercel", href: "https://v0.app" }],
        free: ["7 ข้อความต่อวัน และเครดิต $5 ครั้งเดียว"],
        use: ["ทำหน้าเว็บต้นแบบ ", { text: "อายุ 16 ปีขึ้นไปเท่านั้น", strong: true }],
        minAge: 16,
      },
    ],
  },
  {
    id: "adults",
    minAge: 18,
    title: "เฉพาะอายุ 18 ปีขึ้นไป",
    tools: [
      {
        id: "antigravity",
        links: [{ name: "Google Antigravity", href: "https://antigravity.google" }],
        free: [
          "แพ็กฟรีมี Gemini 4 Hydrogen, Claude Sonnet 4.6 และ Opus 4.6, GPT-OSS โควตารายสัปดาห์ Google เช็กอายุ ",
          { text: 'ปิด "ใช้ข้อมูลของฉัน" ในการตั้งค่า', strong: true },
        ],
      },
      { id: "claude", links: [{ name: "Claude.ai", href: "https://claude.ai" }], free: ["แพ็กฟรี"] },
      { id: "ai-studio", links: [{ name: "Google AI Studio", href: "https://aistudio.google.com" }], free: ["ฟรี"] },
      {
        id: "freebuff",
        links: [{ name: "Freebuff", href: "https://freebuff.com" }],
        free: ["Codebuff เวอร์ชันฟรี มีโฆษณา ใช้ได้ 5 ชั่วโมงต่อวันในไทย"],
      },
      { id: "bolt", links: [{ name: "Bolt.new", href: "https://bolt.new" }], free: ["1 ล้านโทเคนต่อเดือน"] },
      {
        id: "kilo-cline",
        links: [
          { name: "Kilo Code", href: "https://kilocode.ai" },
          { name: "Cline", href: "https://cline.bot" },
        ],
        free: ["ใช้กับโมเดลฟรี"],
      },
    ],
  },
];

export interface NotRecommended {
  label: string;
  text: string;
}

export const NOT_RECOMMENDED: NotRecommended[] = [
  { label: "Cursor", text: "เงื่อนไขกำหนด 18 ปีหรืออายุบรรลุนิติภาวะ ซึ่งในไทยคือ 20 ปี" },
  { label: "Trae", text: "เงื่อนไขเรื่องอายุขัดกันเอง" },
  {
    label: "ไม่ฟรีสำหรับผู้ใช้ใหม่แล้ว",
    text: "Gemini CLI (ล็อกอินบัญชีส่วนตัว), Qwen Code (ล็อกอิน OAuth), Replit แพ็กฟรี, Firebase Studio",
  },
];

/** Plain text of a rich run. */
export const plainText = (rich: Rich): string => rich.map((s) => (typeof s === "string" ? s : s.text)).join("");

/** Every link on the page: the tool names and the links inside their text. */
export function allHrefs(): string[] {
  return AGE_GROUPS.flatMap((g) =>
    g.tools.flatMap((t) => [
      ...t.links.map((l) => l.href),
      ...[...t.free, ...(t.use ?? [])].flatMap((s) => (typeof s !== "string" && s.href ? [s.href] : [])),
    ]),
  );
}
