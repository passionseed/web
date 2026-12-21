"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdmin } from "@/lib/admin/requireAdmin";
import { giveRoles, searchGuildMembers, shiftHighRoles, type GuildPerson } from "@/lib/discord/shiftHighAdmin";
import { isEnrollmentStatus, setEnrollment } from "@/lib/supabase/shift-high-enrollments";
import { joinTeam, shareBoardWithTeam, teamById } from "@/lib/supabase/shift-high-teams";
import { createServiceRoleClient } from "@/utils/supabase/server";

/**
 * Staff actions for SHIFT High orientation (PS-343). Admins only: every action checks first.
 * Nothing here logs a student's name, email or Discord id.
 */

export type AdminResult = { ok: true; message?: string } | { ok: false; error: string };

const uuid = z.string().uuid();
const DISCORD_ID = /^\d{15,22}$/;
const PATH = "/admin/shift/high/students";

export async function setStudentStatus(userId: string, status: string): Promise<AdminResult> {
  const admin = await requireAdmin();
  if (!uuid.safeParse(userId).success || !isEnrollmentStatus(status)) return { ok: false, error: "ข้อมูลไม่ถูก" };
  const saved = await setEnrollment(createServiceRoleClient(), { userId, status, updatedBy: admin.id });
  if (!saved) return { ok: false, error: "ยังบันทึกสถานะไม่ได้ (รอ migration)" };
  revalidatePath(PATH);
  return { ok: true };
}

export async function findDiscordPeople(query: string): Promise<{ ok: true; people: GuildPerson[] } | { ok: false; error: string }> {
  await requireAdmin();
  const q = query.trim().replace(/^@/, "").slice(0, 32);
  if (q.length < 2) return { ok: false, error: "พิมพ์อย่างน้อย 2 ตัว" };
  try {
    const found = await searchGuildMembers(q);
    return found.ok ? { ok: true, people: found.people } : { ok: false, error: "ค้นใน Discord ไม่ได้" };
  } catch {
    return { ok: false, error: "ค้นใน Discord ไม่ได้" };
  }
}

/** Saves the picked Discord account on the student's profile (profiles.discord_uid). */
export async function linkDiscord(userId: string, discordId: string): Promise<AdminResult> {
  await requireAdmin();
  if (!uuid.safeParse(userId).success || !DISCORD_ID.test(discordId)) return { ok: false, error: "ข้อมูลไม่ถูก" };
  const { error } = await createServiceRoleClient().from("profiles").update({ discord_uid: discordId }).eq("id", userId);
  if (error) return { ok: false, error: "บันทึกไม่สำเร็จ" };
  revalidatePath(PATH);
  return { ok: true };
}

/** Gives "SHIFT High R1", and a team role ("R1 ·…") when picked. The student must be in the server already. */
export async function giveShiftHighRoles(discordId: string, teamRoleId?: string): Promise<AdminResult> {
  await requireAdmin();
  if (!DISCORD_ID.test(discordId) || (teamRoleId && !DISCORD_ID.test(teamRoleId))) return { ok: false, error: "ข้อมูลไม่ถูก" };
  try {
    const roles = await shiftHighRoles();
    if (!roles.cohort) return { ok: false, error: "ไม่พบ role \"SHIFT High R1\" ในเซิร์ฟเวอร์" };
    if (teamRoleId && !roles.teams.some((r) => r.id === teamRoleId)) return { ok: false, error: "ไม่พบ role ทีมนี้" };
    const result = await giveRoles(discordId, [roles.cohort.id, ...(teamRoleId ? [teamRoleId] : [])]);
    if (result.ok) return { ok: true, message: "ให้ role แล้ว" };
    return { ok: false, error: result.notMember ? "ยังไม่ได้เข้า Discord" : "ให้ role ไม่สำเร็จ" };
  } catch {
    return { ok: false, error: "ให้ role ไม่สำเร็จ" };
  }
}

export async function addStudentToTeam(userId: string, teamId: string): Promise<AdminResult> {
  await requireAdmin();
  if (!uuid.safeParse(userId).success || !uuid.safeParse(teamId).success) return { ok: false, error: "ข้อมูลไม่ถูก" };
  const db = createServiceRoleClient();
  const team = await teamById(db, teamId);
  if (!team) return { ok: false, error: "ไม่พบทีมนี้" };
  const outcome = await joinTeam(db, teamId, userId);
  if (outcome === "other-team") return { ok: false, error: "อยู่ทีมอื่นแล้ว ให้ออกจากทีมเดิมก่อน" };
  if (outcome === "full") return { ok: false, error: "ทีมนี้คนเต็มแล้ว" };
  if (team.whiteboardId) await shareBoardWithTeam(db, team.whiteboardId, [userId]);
  revalidatePath(PATH);
  revalidatePath("/shift-high/mentor/teams");
  return { ok: true, message: outcome === "already" ? "อยู่ทีมนี้แล้ว" : "เพิ่มเข้าทีมแล้ว" };
}
