import { stationByN } from "@/lib/content/shift-high";
import { COACH_COPY, DEFAULT_TEACH, STATION_TOOLS } from "@/lib/content/shift-high/station-tools";

import type { SubmissionStatus } from "./teams";

/** The newest live answer a team sent for one station, as the coach prompt may quote it. */
export type CoachAnswer = {
  station: number;
  status: SubmissionStatus;
  /** The mentor's note; only quoted when the answer was sent back. */
  note: string | null;
  /** The answer's words (answerText), or null when it has none. */
  text: string | null;
};

/**
 * What the ถาม AI prompt may say about a team: its project line, where its ship is and its own
 * answers. Never names, emails or anything about another team (Big, 21 Dec).
 */
export type CoachTeam = {
  project: string | null;
  station: number;
  answers: CoachAnswer[];
};

const line = (raw: string | null | undefined) => (raw ?? "").replace(/\s+/g, " ").trim();

/**
 * The Thai prompt behind ถาม AI for station `n`: who is asking, the team's project, the stations
 * it has passed, what this station asks (its question and pass checklist), the team's latest
 * answer and a sent-back note, then the coach rules: teach the idea, ask about the team's own
 * project, never write the answers. Every part comes from the content files or the team's own row.
 */
export function coachPrompt(n: number, team: CoachTeam | null): string {
  const station = stationByN(n);
  if (!station) return "";
  const teach = STATION_TOOLS[n]?.teach ?? DEFAULT_TEACH;
  const parts: string[] = [COACH_COPY.me];

  const project = line(team?.project);
  if (project) parts.push(`โปรเจกต์ของทีม: ${project}`);

  if (team) {
    const passed = Array.from({ length: Math.max(0, team.station - 1) }, (_, i) => stationByN(i + 1))
      .filter((s) => s !== undefined)
      .map((s) => `${s.n} ${s.name} (${s.question})`);
    parts.push(passed.length > 0 ? `ทีมผ่านสถานีแล้ว: ${passed.join(", ")}` : "ทีมยังไม่ได้ผ่านสถานีไหน");
  }

  parts.push(`ตอนนี้ทีมทำสถานี ${station.n} ${station.name}: "${station.question}"`);
  parts.push(`สถานีนี้ผ่านเมื่อ:\n${station.cleared.map((c) => `- ${c}`).join("\n")}`);

  const answer = team?.answers.find((a) => a.station === n);
  const text = line(answer?.text);
  const note = answer?.status === "returned" ? line(answer.note) : "";
  if (text) parts.push(`คำตอบล่าสุดที่ทีมส่ง: ${text}`);
  if (note) parts.push(`พี่เมนเทอร์ส่งคำตอบกลับมาพร้อมโน้ตนี้: ${note}`);

  parts.push(
    `ช่วยสอน${teach}ให้ฉันเข้าใจใน 5 นาที ยกตัวอย่างจากเรื่องใกล้ตัวนักเรียน 1 ตัวอย่าง แล้วถามฉันทีละข้อเรื่องโปรเจกต์ของทีมเอง ไล่ตามรายการ "สถานีนี้ผ่านเมื่อ" ให้ฉันตอบเองทุกข้อ คุณแค่ชี้ว่าข้อไหนยังไม่ถึง และยังขาดหลักฐานอะไร${note ? " ช่วยให้ฉันเข้าใจโน้ตของพี่เมนเทอร์ แล้วคิดเองว่าจะแก้ตรงไหน" : ""}`,
  );
  parts.push(COACH_COPY.rules);
  return parts.join("\n\n");
}

/** A ChatGPT link that opens with the prompt filled in. */
export function chatgptUrl(prompt: string): string {
  return `https://chatgpt.com/?q=${encodeURIComponent(prompt)}`;
}
