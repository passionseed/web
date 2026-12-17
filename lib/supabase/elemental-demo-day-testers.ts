import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { createAdminClient } from "@/utils/supabase/admin";

import type { InvitedStudent } from "./elemental-demo-day-rsvp";

/**
 * Test links for the Demo Day form (Angpao, 2026-12-09: "1 test link so I can check
 * the whole process; it will also appear at the admin dashboard"). Staff make one on
 * /admin/hackathon/demo-day; whoever opens it is a made-up test student who goes
 * through the real form, parent link, signature and letter (DMed to the tester's own
 * Discord when given). No real sign-up is created, so no count changes; test answers
 * show on the admin page under "Test" and never in the totals.
 */

const ED = ELEMENTAL_EVENT_EDITION;
const TABLE = "elemental_demo_day_testers";
const LABEL = "elemental-demo-day-test:v1";

export type TesterRow = {
  id: string;
  full_name: string;
  team_name: string;
  discord_user_id: string | null;
  created_at: string;
  revoked_at: string | null;
};

const db = () => createAdminClient();

function fail(where: string, error: unknown): never {
  const code = (error as { code?: string } | null)?.code ?? "error";
  throw new Error(`[demo day testers] ${where} failed (${code})`);
}

export function testerToken(id: string, key: string | undefined = process.env.SUPABASE_SERVICE_ROLE_KEY): string {
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set: test links can't be made.");
  return createHmac("sha256", key).update(`${LABEL}:${id}`).digest("base64url");
}

export function testerToStudent(t: TesterRow): InvitedStudent {
  return {
    registrationId: t.id,
    memberId: t.id,
    fullName: t.full_name,
    nickname: null,
    teamId: null,
    teamName: t.team_name,
    element: "test",
    plot: "test",
    test: true,
  };
}

export async function createTester(
  input: { fullName: string; teamName: string; discordUserId?: string | null },
  adminId: string,
  now: Date = new Date(),
): Promise<{ tester: TesterRow; token: string }> {
  const discord = input.discordUserId?.trim() || null;
  if (discord && !/^\d{17,20}$/.test(discord)) throw new Error("[demo day testers] bad discord id");
  const { data, error } = await db()
    .from(TABLE)
    .insert({
      edition: ED,
      full_name: input.fullName.trim().slice(0, 120) || "นักเรียนทดสอบ",
      team_name: input.teamName.trim().slice(0, 120) || "ทีมทดสอบ",
      discord_user_id: discord,
      created_at: now.toISOString(),
      created_by: adminId,
      revoked_at: null,
    })
    .select("*")
    .maybeSingle();
  if (error) fail("create", error);
  const tester = data as TesterRow;
  return { tester, token: testerToken(tester.id) };
}

export async function revokeTester(id: string, now: Date = new Date()): Promise<void> {
  const { error } = await db().from(TABLE).update({ revoked_at: now.toISOString() }).eq("id", id).eq("edition", ED);
  if (error) fail("revoke", error);
}

/** Live test links, newest first. */
export async function listTesters(): Promise<TesterRow[]> {
  const { data, error } = await db().from(TABLE).select("*").eq("edition", ED).is("revoked_at", null);
  if (error) fail("list", error);
  return ((data as TesterRow[] | null) ?? []).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function liveTesterById(id: string): Promise<TesterRow | null> {
  const { data, error } = await db().from(TABLE).select("*").eq("id", id).eq("edition", ED).is("revoked_at", null).maybeSingle();
  if (error) fail("tester", error);
  return (data as TesterRow | null) ?? null;
}

/** The test student behind a test link, while it is live. */
export async function findTestStudent(token: string): Promise<InvitedStudent | null> {
  for (const t of await listTesters()) {
    const want = Buffer.from(testerToken(t.id));
    const got = Buffer.from(token);
    if (want.length === got.length && timingSafeEqual(want, got)) return testerToStudent(t);
  }
  return null;
}
