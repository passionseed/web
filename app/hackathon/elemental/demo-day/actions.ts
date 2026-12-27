"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { COPY } from "@/components/hackathon/elemental/demo-day-rsvp/copy";
import { testTokenFrom } from "@/lib/hackathon/elemental/demo-day-test-session";
import { requestOrigin } from "@/lib/hackathon/elemental/request-origin";
import { studentsOpen } from "@/lib/supabase/elemental-demo-day-letters";
import { findTestStudent } from "@/lib/supabase/elemental-demo-day-testers";
import { parentSignSchema, rsvpFormSchema, type RsvpForm } from "@/lib/hackathon/elemental/demo-day-rsvp";
import {
  findInvitedStudent,
  saveAttendance,
  saveParentSignature,
  saveRsvpDetails,
  type InvitedStudent,
} from "@/lib/supabase/elemental-demo-day-rsvp";
import { createClient } from "@/utils/supabase/server";

/**
 * The student's Demo Day form (Angpao, 2026-12-09). Every action finds the
 * student again from the signed-in account: nothing about who is answering
 * comes from the browser.
 */

type Fail = { ok: false; error: string };
const PATH = "/hackathon/elemental/demo-day";

async function student(): Promise<InvitedStudent | Fail> {
  // A staff test link (cookie from /hackathon/elemental/demo-day/test/<token>) comes first.
  const testToken = testTokenFrom((await cookies()).getAll());
  if (testToken) {
    const t = await findTestStudent(testToken);
    if (t) return t;
  }
  if (!(await studentsOpen())) return { ok: false, error: COPY.notOpenYet };
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (!user) return { ok: false, error: COPY.signIn };
  const s = await findInvitedStudent(user);
  return s ?? { ok: false, error: COPY.notInvitedBody };
}

function log(where: string, error: unknown) {
  console.error(`[demo day rsvp] ${where}`, error instanceof Error ? error.message : "error");
}

export async function chooseAttendance(attending: boolean): Promise<{ ok: true } | Fail> {
  if (typeof attending !== "boolean") return { ok: false, error: COPY.invalid };
  try {
    const s = await student();
    if ("ok" in s) return s;
    await saveAttendance(s, attending);
    revalidatePath(PATH);
    return { ok: true };
  } catch (error) {
    log("attendance", error);
    return { ok: false, error: COPY.systemError };
  }
}

export async function saveDetails(raw: RsvpForm): Promise<{ ok: true; guestsAlreadyListed: number } | Fail> {
  const parsed = rsvpFormSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: COPY.invalid };
  try {
    const s = await student();
    if ("ok" in s) return s;
    const r = await saveRsvpDetails(s, parsed.data);
    if (r.state === "not_attending") return { ok: false, error: COPY.notAttending };
    revalidatePath(PATH);
    return { ok: true, guestsAlreadyListed: r.guestsAlreadyListed };
  } catch (error) {
    log("details", error);
    return { ok: false, error: COPY.systemError };
  }
}

/** The parent signs on the student's phone (mode in_person). */
export async function signHere(raw: unknown): Promise<{ ok: true } | Fail> {
  const parsed = parentSignSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: COPY.invalid };
  try {
    const s = await student();
    if ("ok" in s) return s;
    const r = await saveParentSignature(s.memberId, { ...parsed.data, mode: "in_person", ...(await requestOrigin()) });
    if (r === "ok") {
      revalidatePath(PATH);
      return { ok: true };
    }
    return { ok: false, error: r === "not_drawn" ? COPY.notDrawn : r === "not_attending" ? COPY.notAttending : COPY.notInvited };
  } catch (error) {
    log("sign here", error);
    return { ok: false, error: COPY.systemError };
  }
}
