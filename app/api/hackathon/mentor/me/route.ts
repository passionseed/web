import { NextRequest, NextResponse } from "next/server";
import {
  getMentorBySessionToken,
  updateMentorProfile,
  MENTOR_SESSION_COOKIE,
  mentorSessionCookieOptions,
} from "@/lib/hackathon/mentor-db";
import type { MentorProfile } from "@/types/mentor";

async function getAuthenticatedMentor(req: NextRequest): Promise<MentorProfile | null> {
  const token = req.cookies.get(MENTOR_SESSION_COOKIE)?.value;
  if (!token) return null;
  return getMentorBySessionToken(token);
}

export async function GET(req: NextRequest) {
  const token = req.cookies.get(MENTOR_SESSION_COOKIE)?.value;
  const mentor = token ? await getMentorBySessionToken(token) : null;
  if (!token || !mentor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const res = NextResponse.json({ mentor });
  // The dashboard calls this on every load: refresh the cookie so it slides with the session.
  res.cookies.set(MENTOR_SESSION_COOKIE, token, mentorSessionCookieOptions());
  return res;
}

export async function PATCH(req: NextRequest) {
  const mentor = await getAuthenticatedMentor(req);
  if (!mentor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const allowed = [
      "full_name",
      "nickname",
      "profession",
      "institution",
      "bio",
      "photo_url",
      "session_type",
      "instagram_url",
      "linkedin_url",
      "website_url",
      "max_hours_per_week",
    ] as const;
    const updates: Record<string, unknown> = {};
    for (const key of allowed) {
      if (key in body) updates[key] = body[key];
    }

    if ("nickname" in updates) {
      // Optional, short, one line. Empty clears it.
      const nick = typeof updates.nickname === "string" ? updates.nickname.replace(/\s+/g, " ").trim().slice(0, 40) : "";
      updates.nickname = nick || null;
    }

    const updated = await updateMentorProfile(mentor.id, updates);
    return NextResponse.json({ mentor: updated });
  } catch (err) {
    console.error("Mentor profile update error:", err);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}
