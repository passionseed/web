/**
 * Checks the self-serve mentor sign-up form (/hackathon/mentor/register).
 * Pure: the route does the rate limit, the duplicate check and the writes.
 * Errors are Thai first with English, since the form is bilingual.
 */

export type MentorSignup = {
  full_name: string;
  /** ชื่อเล่น, optional: what students call them. */
  nickname: string;
  email: string;
  password: string;
  /** What they're good at: shown to students under their name. */
  profession: string;
  institution: string;
  bio: string;
};

export type MentorSignupCheck = { ok: true; value: MentorSignup } | { ok: false; error: string };

const LIMITS = { full_name: 120, nickname: 40, email: 254, profession: 120, institution: 120, bio: 600 } as const;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export function checkMentorSignup(body: unknown): MentorSignupCheck {
  if (!body || typeof body !== "object") return { ok: false, error: "คำขอไม่ถูกต้อง (Invalid request)" };
  const b = body as Record<string, unknown>;
  const value: MentorSignup = {
    full_name: text(b.full_name),
    nickname: text(b.nickname),
    email: text(b.email).toLowerCase(),
    password: typeof b.password === "string" ? b.password : "",
    profession: text(b.profession),
    institution: text(b.institution),
    bio: text(b.bio),
  };
  if (!value.full_name) return { ok: false, error: "ใส่ชื่อ (Enter your name)" };
  if (!EMAIL.test(value.email)) return { ok: false, error: "อีเมลไม่ถูกต้อง (Check your email)" };
  if (value.password.length < 8 || value.password.length > 200) {
    return { ok: false, error: "รหัสผ่านอย่างน้อย 8 ตัว (Password: at least 8 characters)" };
  }
  if (!value.profession) return { ok: false, error: "ใส่ความถนัดของคุณ (Enter your specialty)" };
  for (const [key, max] of Object.entries(LIMITS) as [keyof typeof LIMITS, number][]) {
    if (value[key].length > max) return { ok: false, error: `ข้อความยาวเกินไป (Too long: ${key})` };
  }
  return { ok: true, value };
}

/** Where staff approve self-serve mentors (the hackathon mentors admin, admin login required). */
export const MENTOR_APPROVE_PATH = "/admin/hackathon/mentors";

/** Typed text in a Discord post: one line, no markdown or links that could dress it up, capped. */
function plain(s: string, max = 120): string {
  const one = s.replace(/\s+/g, " ").replace(/[*_~`|>#[\]()<]/g, "").replace(/https?:\/\//gi, "").trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
}

/**
 * The staff Discord ping when a mentor signs up: who, what they're good at,
 * where they're from, and the approve link. No email or password.
 */
export function mentorSignedUpMessage(input: { full_name: string; profession: string; institution: string; bio: string; approveUrl: string }): string {
  const who = [plain(input.full_name), plain(input.profession), plain(input.institution)].filter(Boolean).join(" · ");
  const lines = [`🧑‍🏫 New Elemental mentor: **${who}**`, `needs approval: ${input.approveUrl}`];
  if (input.bio) lines.push(`> ${plain(input.bio, 280)}`);
  return lines.join("\n");
}
