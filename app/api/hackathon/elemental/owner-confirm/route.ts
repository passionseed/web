import { createHash } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";

import {
  CONFIRM_TERMS,
  checkOwnerConfirm,
  ownerConfirmMessage,
  type OwnerConfirmRecord,
} from "@/lib/hackathon/elemental/owner-confirm";
import { findOwnerByEmail, loadOwnerConfirm, saveOwnerConfirm, saveOwnerEmail } from "@/lib/hackathon/elemental/owner-confirm-store";
import { parseOwnerElement, verifyOwnerLink } from "@/lib/hackathon/elemental/owner-link";
import { closeOwnerMentor } from "@/lib/hackathon/elemental/owner-mentor-store";
import { loadOwnerOrgMeta } from "@/lib/hackathon/elemental/owner-register-store";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { safeServerError } from "@/lib/security/route-guards";

const SAVES_PER_ORG_PER_HOUR = 20;

/**
 * POST /api/hackathon/elemental/owner-confirm
 * Body: { o, el, s, name, title, credit, email, roles, agree }
 *
 * Saves a problem owner's confirmation (which parts they take on, and their
 * typed name as an e-signature on CONFIRM_TERMS) as a new JSON record in the
 * bucket, then pings the team's Discord channel. Saving again makes a newer
 * record; the page shows the newest. The email becomes a login for the
 * owner page (/hackathon/elemental/owner). Turning mentor off closes the
 * owner's mentor hours, so students stop seeing them.
 */
export async function POST(request: NextRequest) {
  if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "คำขอไม่ถูกต้อง" }, { status: 400 });
  }

  const element = parseOwnerElement(body.el);
  if (!verifyOwnerLink(body.o, element, body.s)) {
    return NextResponse.json({ error: "ลิงก์นี้ใช้ไม่ได้" }, { status: 403 });
  }
  const org = body.o as string;

  // Owners save a handful of times; the cap also stops a link from being used
  // to test many emails against the "used by another org" answer below.
  const limitKey = createHash("sha256").update(`elemental-owner-confirm:${org}`).digest("hex");
  if (!(await checkRateLimit(limitKey, SAVES_PER_ORG_PER_HOUR)).allowed) {
    return NextResponse.json({ error: "บันทึกบ่อยเกินไป รอสักครู่แล้วลองใหม่" }, { status: 429 });
  }

  // A plain mentor (registered with no problem of their own) can't take on the clip or judging.
  const meta = await loadOwnerOrgMeta(org).catch(() => null);
  const roles = meta?.mentorOnly ? { clip: false, judge: false, demoDay: false, mentor: true } : body.roles;
  const check = checkOwnerConfirm({ ...body, roles });
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });

  const record: OwnerConfirmRecord = {
    v: 1,
    org,
    element,
    ...check.value,
    terms: [...CONFIRM_TERMS],
    savedAt: new Date().toISOString(),
  };

  try {
    // An email that already logs in to another org can't be used here: say so
    // before saving, rather than showing "saved" with a login that won't work.
    const emailOwner = await findOwnerByEmail(record.email);
    if (emailOwner && emailOwner.org !== org) {
      return NextResponse.json(
        { error: "อีเมลนี้ใช้เข้าหน้าเจ้าของโจทย์ขององค์กรอื่นแล้ว ใช้อีเมลอื่น หรือทักทีมงาน" },
        { status: 409 }
      );
    }

    const previous = await loadOwnerConfirm(org);
    await saveOwnerConfirm(record);
    await saveOwnerEmail(record.email, { org, element });
    if (previous?.roles.mentor && !record.roles.mentor) await closeOwnerMentor(org);

    const webhook = process.env.ELEMENTAL_OWNER_UPLOADS_WEBHOOK_URL;
    if (webhook) {
      // The owner's save already worked; a failed ping must not tell them otherwise.
      await fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: ownerConfirmMessage(record, previous !== null), allowed_mentions: { parse: [] } }),
      }).catch((error) => console.error("Owner confirmation ping failed", error));
    }
    return NextResponse.json({ record });
  } catch (error) {
    return safeServerError("Couldn't save the confirmation", error);
  }
}
