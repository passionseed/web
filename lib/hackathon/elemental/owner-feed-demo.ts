import { buildOwnerFeed, type FeedTeamInput, type OwnerFeed } from "./owner-feed";
import type { OwnerElement } from "./owner-link";

/**
 * Made-up teams for the owner feed's demo page, the digest preview and the
 * script's --demo: no real team, student or booking. The ids are fixed so the
 * placeholder codes stay the same.
 */

/** The demo's clock: Tue 8 Dec 2026, 09:00 Bangkok (a digest morning). */
export const DEMO_NOW = new Date("2026-12-08T02:00:00Z");

const t = (iso: string) => new Date(iso).toISOString();

const DEMO_TEAMS: FeedTeamInput[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    hackathonTeamId: "00000000-0000-4000-9000-000000000001",
    boardName: "Rainmakers",
    boardHidden: false,
    checkinDays: ["2026-12-07", "2026-12-08"],
    testers: [
      {
        at: t("2026-12-07T13:10:00Z"),
        tried: "ให้แม่ค้าในตลาดลองใช้ถังเก็บน้ำฝนแบบพับได้ 1 วัน",
        changed: "เพิ่มตะแกรงกันใบไม้ เพราะน้ำขุ่นตั้งแต่ชั่วโมงแรก",
      },
      { at: t("2026-12-08T01:30:00Z"), tried: "ถามคนขับวินว่าจะวางถังไว้ตรงไหนได้บ้าง", changed: null },
    ],
    bookings: [{ slot: t("2026-12-08T07:30:00Z"), status: "confirmed" }],
    handedIn: false,
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    hackathonTeamId: "00000000-0000-4000-9000-000000000002",
    boardName: "น้ำใสไปต่อ",
    boardHidden: false,
    checkinDays: ["2026-12-07"],
    testers: [
      {
        at: t("2026-12-06T12:00:00Z"),
        tried: "ให้เพื่อนในห้องลองแผนที่จุดเติมน้ำฟรีรอบโรงเรียน",
        changed: "ย้ายปุ่มค้นหาขึ้นบนสุด คนส่วนใหญ่หาไม่เจอ",
      },
    ],
    bookings: [{ slot: t("2026-12-09T11:00:00Z"), status: "pending" }],
    handedIn: false,
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    hackathonTeamId: "00000000-0000-4000-9000-000000000003",
    boardName: null,
    boardHidden: false,
    checkinDays: ["2026-12-08"],
    testers: [],
    bookings: [],
    handedIn: false,
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    hackathonTeamId: null,
    boardName: null,
    boardHidden: false,
    checkinDays: [],
    testers: [],
    bookings: [],
    handedIn: false,
  },
];

export function demoOwnerFeed(element: OwnerElement = "water", now: Date = DEMO_NOW): OwnerFeed {
  return buildOwnerFeed({ element, teams: DEMO_TEAMS, unmatchedBookings: 1, now });
}

export const DEMO_ORG_NAME = "องค์กรตัวอย่าง";
