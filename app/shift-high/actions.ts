"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { skillById } from "@/lib/content/shift-high";
import { cleanEvidence, isValidLevel, isValidStation } from "@/lib/shift-high/progress";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import {
  grantLevel,
  isTreeVisibility,
  revokeGrant,
  setStation,
  setTreeVisibility,
} from "@/lib/supabase/shift-high-skills";
import { createServiceRoleClient } from "@/utils/supabase/server";

/**
 * Every write for the SHIFT High map and skill tree. Each action checks who is
 * calling, then writes with the service role (the tables have no RLS policies).
 * A student may move only their own ship; only mentors grant or revoke levels.
 */

export type ShiftHighActionResult = { ok: true } | { ok: false; error: string };

const fail = (error: string): ShiftHighActionResult => ({ ok: false, error });
const uuid = z.string().uuid();

function refresh() {
  revalidatePath("/shift-high/map");
  revalidatePath("/shift-high/skills");
  revalidatePath("/shift-high/mentor");
  revalidatePath("/shift-high/u/[id]", "page");
}

async function guarded(run: () => Promise<ShiftHighActionResult>): Promise<ShiftHighActionResult> {
  try {
    const result = await run();
    if (result.ok) refresh();
    return result;
  } catch (error) {
    console.error("SHIFT High action failed:", error);
    return fail("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
  }
}

/** A student moves their own ship. Mentors may move anyone's by passing studentId. */
export async function moveShip(station: number, studentId?: string): Promise<ShiftHighActionResult> {
  return guarded(async () => {
    const viewer = await getShiftHighViewer();
    if (!viewer) return fail("ล็อกอินก่อนนะ");
    if (!isValidStation(station)) return fail("ไม่มีสถานีนี้");
    let target = viewer.userId;
    if (studentId && studentId !== viewer.userId) {
      if (!viewer.isMentor) return fail("เฉพาะเมนเทอร์");
      if (!uuid.safeParse(studentId).success) return fail("ไม่พบนักเรียนคนนี้");
      target = studentId;
    }
    await setStation(createServiceRoleClient(), { userId: target, station, updatedBy: viewer.userId });
    return { ok: true };
  });
}

export async function grantSkill(input: {
  studentId: string;
  skillId: string;
  level: number;
  evidence: string;
}): Promise<ShiftHighActionResult> {
  return guarded(async () => {
    const viewer = await getShiftHighViewer();
    if (!viewer?.isMentor) return fail("เฉพาะเมนเทอร์");
    if (!uuid.safeParse(input.studentId).success) return fail("ไม่พบนักเรียนคนนี้");
    const skill = skillById(input.skillId);
    if (!skill) return fail("ไม่มีสกิลนี้");
    if (!isValidLevel(skill.levels.length, input.level)) return fail("ไม่มีเลเวลนี้");
    const evidence = cleanEvidence(input.evidence);
    if (!evidence) return fail("ใส่หลักฐานที่เห็น 1 ถึง 500 ตัวอักษร");
    await grantLevel(createServiceRoleClient(), {
      userId: input.studentId,
      skillId: skill.id,
      level: input.level,
      evidence,
      grantedBy: viewer.userId,
    });
    return { ok: true };
  });
}

export async function revokeSkill(input: { studentId: string; grantId: string }): Promise<ShiftHighActionResult> {
  return guarded(async () => {
    const viewer = await getShiftHighViewer();
    if (!viewer?.isMentor) return fail("เฉพาะเมนเทอร์");
    if (!uuid.safeParse(input.studentId).success || !uuid.safeParse(input.grantId).success) {
      return fail("ไม่พบรายการนี้");
    }
    const done = await revokeGrant(createServiceRoleClient(), {
      grantId: input.grantId,
      userId: input.studentId,
      revokedBy: viewer.userId,
    });
    return done ? { ok: true } : fail("ไม่พบรายการนี้ ลองรีเฟรชหน้า");
  });
}

/** A student picks who may see their own skill tree. */
export async function setMyTreeVisibility(visibility: string): Promise<ShiftHighActionResult> {
  return guarded(async () => {
    const viewer = await getShiftHighViewer();
    if (!viewer) return fail("ล็อกอินก่อนนะ");
    if (!isTreeVisibility(visibility)) return fail("ไม่มีตัวเลือกนี้");
    await setTreeVisibility(createServiceRoleClient(), { userId: viewer.userId, visibility });
    return { ok: true };
  });
}
