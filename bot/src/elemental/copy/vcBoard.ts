import { plot } from "./teams";

/**
 * The staff DM (features/vcboard.ts), sent to a Host, Helper or Mentor who
 * joins a team's voice room. Thai first, short, no em dashes.
 * Every Thai line waits for a native review before the event ([TH-REVIEW]).
 */
export interface StaffDmCopy {
  project: string;
  slot: number | null;
  boardUrl: string | null;
  /** Omitted (undefined) while ELEMENTAL_TEAM_NOTES_LIVE is off: the DM has no notes line at all. */
  notesUrl?: string | null;
}

export const VCBOARD = {
  // [TH-REVIEW] the DM; one line per link, with a fallback when a link is missing.
  dm: (d: StaffDmCopy) =>
    [
      `คุณเข้าห้องเสียงของทีม **${d.project}**${typeof d.slot === "number" ? ` (แปลง ${plot(d.slot)})` : ""}`,
      d.boardUrl ? `ไวท์บอร์ด: <${d.boardUrl}>` : "ไวท์บอร์ด: ทีมนี้ยังไม่มี",
      ...(d.notesUrl === undefined ? [] : [d.notesUrl ? `โน้ตทีมงาน: <${d.notesUrl}>` : "โน้ตทีมงาน: ทีมนี้ยังไม่มีหน้าโน้ต"]),
      "ข้อความนี้ส่งถึงทีมงานเท่านั้น",
    ].join("\n"),
} as const;
