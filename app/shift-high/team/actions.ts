"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  boardIdFrom,
  cleanLine,
  cleanNote,
  DANGER_NOTE_MAX,
  isInviteToken,
  isValidStation,
  PROJECT_MAX,
  REVIEW_NOTE_MAX,
  TEAM_NAME_MAX,
} from "@/lib/shift-high/teams";
import { isSeed } from "@/lib/shift-high/rocket";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import {
  createTeam,
  joinTeam,
  leaveTeam,
  leaveTeamBoard,
  memberIds,
  reviewSubmission,
  rotateInvite,
  setTeamShipSeed,
  shareBoardWithTeam,
  teamById,
  teamByToken,
  teamForUser,
  updateTeam,
} from "@/lib/supabase/shift-high-teams";
import { createBoard, roleFor } from "@/lib/supabase/whiteboards";
import { canManage } from "@/lib/whiteboard/core";
import { createServiceRoleClient } from "@/utils/supabase/server";

/**
 * Every write for SHIFT High teams (PS-343). Each action checks who is calling, then writes
 * with the service role (the tables have no RLS policies). Students change only their own
 * team; only mentors review answers or move a ship by hand.
 */

export type TeamActionResult = { ok: true; teamId?: string } | { ok: false; error: string };

const fail = (error: string): TeamActionResult => ({ ok: false, error });

const SIGN_IN = "ล็อกอินก่อนนะ";
const NO_TEAM = "คุณยังไม่มีทีม";
const IN_OTHER_TEAM = "คุณอยู่ในทีมอื่นแล้ว ออกจากทีมเดิมก่อน";
const BAD_BOARD_LINK = "ลิงก์บอร์ดไม่ถูก ก๊อปลิงก์จากแถบที่อยู่ของบอร์ดมาวาง";
const BOARD_NOT_MINE = "ผูกได้เฉพาะคนที่สร้างบอร์ดนี้ ให้เพื่อนที่สร้างบอร์ดเป็นคนผูก";
const MENTORS_ONLY = "เฉพาะเมนเทอร์";
const uuid = z.string().uuid();

function refresh() {
  revalidatePath("/shift-high/team");
  revalidatePath("/shift-high/map");
  revalidatePath("/shift-high/mentor/teams");
}

async function guarded(run: () => Promise<TeamActionResult>): Promise<TeamActionResult> {
  try {
    const result = await run();
    if (result.ok) refresh();
    return result;
  } catch (error) {
    console.error("SHIFT High team action failed:", error);
    return fail("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
  }
}

/**
 * Only the board's owner may attach it: attaching makes every team member (anyone holding the
 * team's invite link) an editor of the board, which is the owner's call, not an editor's.
 */
async function mayAttach(boardId: string, userId: string): Promise<boolean> {
  const role = await roleFor(boardId, { id: userId, name: "", avatarUrl: null, isAdmin: false });
  return Boolean(role && canManage(role));
}

async function attach(teamId: string, boardId: string): Promise<TeamActionResult> {
  const db = createServiceRoleClient();
  const ok = await updateTeam(db, teamId, { whiteboardId: boardId });
  if (!ok) return fail("บอร์ดนี้เป็นของทีมอื่นแล้ว");
  await shareBoardWithTeam(db, boardId, await memberIds(db, teamId));
  revalidatePath(`/whiteboard/${boardId}`);
  return { ok: true, teamId };
}

/** Makes a fresh board for the team, owned by `ownerId` and named after the team, and links it. */
async function newTeamBoard(teamId: string, teamName: string, ownerId: string): Promise<void> {
  const boardId = await createBoard({ id: ownerId, name: "", avatarUrl: null, isAdmin: false }, teamName);
  const db = createServiceRoleClient();
  await updateTeam(db, teamId, { whiteboardId: boardId });
  await shareBoardWithTeam(db, boardId, await memberIds(db, teamId));
}

/**
 * Makes a team with its own fresh whiteboard (Big, 21 Dec: "just create a new board at team page
 * and invite friends there"). Friends join through the team's invite link, which also lets them
 * draw on the board.
 */
export async function createMyTeam(input: { name: string; project?: string }): Promise<TeamActionResult> {
  return guarded(async () => {
    const viewer = await getShiftHighViewer();
    if (!viewer) return fail(SIGN_IN);
    const name = cleanLine(input.name, TEAM_NAME_MAX);
    if (!name) return fail(`ตั้งชื่อทีม ไม่เกิน ${TEAM_NAME_MAX} ตัวอักษร`);
    const project = input.project?.trim() ? cleanLine(input.project, PROJECT_MAX) : null;
    if (input.project?.trim() && !project) return fail(`เล่าโปรเจกต์ได้ไม่เกิน ${PROJECT_MAX} ตัวอักษร`);

    const db = createServiceRoleClient();
    const team = await createTeam(db, { name, project, createdBy: viewer.userId });
    if (!team) return fail(IN_OTHER_TEAM);
    try {
      await newTeamBoard(team.id, name, viewer.userId);
    } catch (error) {
      // The team stands; the team page offers to make the board again.
      console.error("SHIFT High team board failed:", error);
    }
    return { ok: true, teamId: team.id };
  });
}

/** For a team without a board (it failed, or it was deleted): make a fresh one. */
export async function makeMyTeamBoard(): Promise<TeamActionResult> {
  return guarded(async () => {
    const viewer = await getShiftHighViewer();
    if (!viewer) return fail(SIGN_IN);
    const db = createServiceRoleClient();
    const team = await teamForUser(db, viewer.userId);
    if (!team) return fail(NO_TEAM);
    if (team.whiteboardId) return { ok: true, teamId: team.id };
    await newTeamBoard(team.id, team.name, viewer.userId);
    return { ok: true, teamId: team.id };
  });
}

export async function joinTeamByInvite(token: string): Promise<TeamActionResult> {
  return guarded(async () => {
    const viewer = await getShiftHighViewer();
    if (!viewer) return fail(SIGN_IN);
    if (!isInviteToken(token)) return fail("ลิงก์ชวนนี้ใช้ไม่ได้");
    const db = createServiceRoleClient();
    const team = await teamByToken(db, token);
    if (!team) return fail("ลิงก์ชวนนี้ใช้ไม่ได้ ขอลิงก์ใหม่จากเพื่อนในทีม");
    const outcome = await joinTeam(db, team.id, viewer.userId);
    if (outcome === "other-team") return fail(IN_OTHER_TEAM);
    if (outcome === "full") return fail("ทีมนี้คนเต็มแล้ว");
    if (team.whiteboardId) await shareBoardWithTeam(db, team.whiteboardId, [viewer.userId]);
    return { ok: true, teamId: team.id };
  });
}

export async function leaveMyTeam(): Promise<TeamActionResult> {
  return guarded(async () => {
    const viewer = await getShiftHighViewer();
    if (!viewer) return fail(SIGN_IN);
    const db = createServiceRoleClient();
    const team = await teamForUser(db, viewer.userId);
    if (!team) return fail(NO_TEAM);
    await leaveTeam(db, team.id, viewer.userId);
    // Board access follows the team: off the board too, and the board passes on if they owned it.
    if (team.whiteboardId) await leaveTeamBoard(db, team.whiteboardId, viewer.userId, await memberIds(db, team.id));
    return { ok: true };
  });
}

export async function updateMyTeam(input: { name: string; project: string }): Promise<TeamActionResult> {
  return guarded(async () => {
    const viewer = await getShiftHighViewer();
    if (!viewer) return fail(SIGN_IN);
    const name = cleanLine(input.name, TEAM_NAME_MAX);
    if (!name) return fail(`ตั้งชื่อทีม ไม่เกิน ${TEAM_NAME_MAX} ตัวอักษร`);
    const project = input.project.trim() ? cleanLine(input.project, PROJECT_MAX) : null;
    if (input.project.trim() && !project) return fail(`เล่าโปรเจกต์ได้ไม่เกิน ${PROJECT_MAX} ตัวอักษร`);
    const db = createServiceRoleClient();
    const team = await teamForUser(db, viewer.userId);
    if (!team) return fail(NO_TEAM);
    await updateTeam(db, team.id, { name, project });
    return { ok: true, teamId: team.id };
  });
}

/** Attaches the board the team made on /whiteboard, from its link. */
export async function attachMyBoard(link: string): Promise<TeamActionResult> {
  return guarded(async () => {
    const viewer = await getShiftHighViewer();
    if (!viewer) return fail(SIGN_IN);
    const boardId = boardIdFrom(link);
    if (!boardId) return fail(BAD_BOARD_LINK);
    const db = createServiceRoleClient();
    const team = await teamForUser(db, viewer.userId);
    if (!team) return fail(NO_TEAM);
    if (!(await mayAttach(boardId, viewer.userId))) return fail(BOARD_NOT_MINE);
    return attach(team.id, boardId);
  });
}

/** Parks the team's ship in the black hole (stuck or pivoting), or takes it out. */
export async function setMyDanger(on: boolean, note?: string): Promise<TeamActionResult> {
  return guarded(async () => {
    const viewer = await getShiftHighViewer();
    if (!viewer) return fail(SIGN_IN);
    const db = createServiceRoleClient();
    const team = await teamForUser(db, viewer.userId);
    if (!team) return fail(NO_TEAM);
    const text = note?.trim() ? cleanLine(note, DANGER_NOTE_MAX) : null;
    if (on && note?.trim() && !text) return fail(`เล่าได้ไม่เกิน ${DANGER_NOTE_MAX} ตัวอักษร`);
    await updateTeam(db, team.id, { danger: on ? { on: true, note: text } : { on: false } });
    return { ok: true, teamId: team.id };
  });
}

/** A new invite link, for when the old one reached someone it shouldn't. Any member may do it. */
export async function newInviteLink(): Promise<TeamActionResult> {
  return guarded(async () => {
    const viewer = await getShiftHighViewer();
    if (!viewer) return fail(SIGN_IN);
    const db = createServiceRoleClient();
    const team = await teamForUser(db, viewer.userId);
    if (!team) return fail(NO_TEAM);
    await rotateInvite(db, team.id);
    return { ok: true, teamId: team.id };
  });
}

/** Saves the team's rolled rocket design. Any member may roll it. */
export async function setMyRocket(seed: number): Promise<TeamActionResult> {
  return guarded(async () => {
    const viewer = await getShiftHighViewer();
    if (!viewer) return fail(SIGN_IN);
    if (!isSeed(seed)) return fail("ลายยานนี้ใช้ไม่ได้");
    const db = createServiceRoleClient();
    const team = await teamForUser(db, viewer.userId);
    if (!team) return fail(NO_TEAM);
    const saved = await setTeamShipSeed(db, team.id, seed);
    return saved ? { ok: true, teamId: team.id } : fail("ยังบันทึกลายยานไม่ได้ ลายที่เห็นยังไม่ถูกเก็บ");
  });
}

// ── Mentors ──────────────────────────────────────────────────────────────────

/** Approve: the ship moves one station on. Send back: the note is required and the whole team reads it. */
export async function reviewAnswer(input: { submissionId: string; approve: boolean; note?: string }): Promise<TeamActionResult> {
  return guarded(async () => {
    const viewer = await getShiftHighViewer();
    if (!viewer?.isMentor) return fail(MENTORS_ONLY);
    if (!uuid.safeParse(input.submissionId).success) return fail("ไม่พบคำตอบนี้");
    const note = input.note?.trim() ? cleanNote(input.note, REVIEW_NOTE_MAX) : null;
    if (input.note?.trim() && !note) return fail(`โน้ตยาวได้ไม่เกิน ${REVIEW_NOTE_MAX} ตัวอักษร`);
    if (!input.approve && !note) return fail("ส่งกลับต้องมีโน้ตบอกทีมว่าให้ไปดูตรงไหน");
    const outcome = await reviewSubmission(createServiceRoleClient(), {
      id: input.submissionId,
      reviewerId: viewer.userId,
      approve: input.approve,
      note,
    });
    if (!outcome) return fail("คำตอบนี้มีคนตรวจไปแล้ว หรือทีมส่งใหม่แล้ว ลองรีเฟรชหน้า");
    return { ok: true, teamId: outcome.teamId };
  });
}

/** A mentor corrects where a team's ship is. Approving answers is the usual way it moves. */
export async function setTeamStation(teamId: string, station: number): Promise<TeamActionResult> {
  return guarded(async () => {
    const viewer = await getShiftHighViewer();
    if (!viewer?.isMentor) return fail(MENTORS_ONLY);
    if (!uuid.safeParse(teamId).success) return fail("ไม่พบทีมนี้");
    if (!isValidStation(station)) return fail("ไม่มีสถานีนี้");
    const db = createServiceRoleClient();
    if (!(await teamById(db, teamId))) return fail("ไม่พบทีมนี้");
    await updateTeam(db, teamId, { station });
    return { ok: true, teamId };
  });
}

/** A mentor takes a team's ship out of the black hole once they have helped. */
export async function clearTeamDanger(teamId: string): Promise<TeamActionResult> {
  return guarded(async () => {
    const viewer = await getShiftHighViewer();
    if (!viewer?.isMentor) return fail(MENTORS_ONLY);
    if (!uuid.safeParse(teamId).success) return fail("ไม่พบทีมนี้");
    await updateTeam(createServiceRoleClient(), teamId, { danger: { on: false } });
    return { ok: true, teamId };
  });
}
