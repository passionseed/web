import { rankBoard, type BoardEntry, type PublicBoardEntry } from "@/lib/hackathon/elemental/team-style-board";
import { clampStyle, DEFAULT_STYLE, type TeamNameStyle } from "@/lib/hackathon/elemental/team-style";

import { DEMO_TEAM_KEY } from "../team-style/demo";

/**
 * Made-up teams for /hackathon/elemental/leaderboard/demo (dev and PR
 * previews only). Names and schools are invented; styles go through the same
 * clamp as real teams. story: when staff approved a member's Instagram Story
 * proof (ranks the team, shows its whole style); none means unranked.
 */
type Demo = [key: string, name: string, schools: string[], style: Partial<TeamNameStyle>, story: string | null, solo?: boolean];

const TEAMS: Demo[] = [
  [DEMO_TEAM_KEY, "ไฟป่า", ["สตรีวิทยา", "เตรียมอุดมศึกษา"], { font: "pattaya", effect: "gradient", pair: "fire" }, "2026-11-28T09:00:00Z"],
  ["tdemo0mkng", "Mekong Menders", ["ยุพราชวิทยาลัย"], { font: "chakra", color: "water", effect: "offset" }, "2026-11-28T11:00:00Z"],
  ["tdemo0soil", "ทีมดินดี", ["ขอนแก่นวิทยายน"], { font: "chonburi", color: "earth", effect: "marker" }, "2026-11-29T02:00:00Z"],
  ["tdemo0smog", "Smog Busters", ["หาดใหญ่วิทยาลัย", "มหาวชิราวุธ"], { font: "trirong-italic", color: "air", effect: "offset" }, "2026-11-29T08:00:00Z"],
  ["tdemo0lung", "ลมหายใจเมือง", ["สามเสนวิทยาลัย"], { font: "sriracha", color: "leaf" }, "2026-11-30T04:00:00Z"],
  ["tdemo0coral", "Coral Kids", ["ระยองวิทยาคม"], { font: "chonburi", color: "water", effect: "offset" }, "2026-12-01T03:00:00Z"],
  ["tdemo0aeth", "สายน้ำไม่หลับ", ["มหิดลวิทยานุสรณ์"], { font: "trirong-italic", effect: "gradient", pair: "dusk" }, null],
  ["tdemo0plas", "Plastic Zero", ["KIS International School"], { font: "pattaya", color: "rose", effect: "offset" }, null],
  ["tdemo0clear", "น้ำใสใจจริง", ["ภูเก็ตวิทยาลัย"], { color: "water" }, null],
  ["tdemo0back", "เด็กหลังห้อง", ["อุดรพิทยานุกูล", "อุดรพิชัยรักษ์พิทยา", "สตรีราชินูทิศ"], { font: "sriracha", color: "ember" }, null],
  ["tdemo0404", "404 Not Found", ["สวนกุหลาบวิทยาลัย"], { color: "amber", font: "chakra" }, null],
  ["sdemo0wolf", "หมาป่าเดียวดาย", ["บดินทรเดชา (สิงห์ สิงหเสนี)"], {}, null, true],
];

export function demoBoard(): PublicBoardEntry[] {
  const entries: BoardEntry[] = TEAMS.map(([key, name, schools, style, story, solo], i) => ({
    key,
    id: key,
    solo: Boolean(solo),
    name,
    style: clampStyle({ ...DEFAULT_STYLE, ...style }, 0, story !== null),
    schools,
    devices: 0,
    paid: 0,
    hidden: false,
    storyProofAt: story,
    nameSetAt: new Date(Date.UTC(2026, 10, 25, i)).toISOString(),
  }));
  return rankBoard(entries);
}
