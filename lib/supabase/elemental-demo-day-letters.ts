import "server-only";

import { randomUUID } from "node:crypto";

import sharp from "sharp";

import { CERT_SIGNER_FALLBACK, type CertificateSigner } from "@/lib/hackathon/elemental/certificate";
import { LETTER_DEFAULTS, LETTER_FIRST_NUMBER, letterContent, letterStatus, lettersReady, type LetterSettings, type LetterStatus } from "@/lib/hackathon/elemental/demo-day-letter";
import { renderLetterPdf } from "@/lib/hackathon/elemental/demo-day-letter-pdf";
import { demoDayOpenToStudents } from "@/lib/hackathon/elemental/demo-day-rsvp";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { createAdminClient } from "@/utils/supabase/admin";

import { listTesters } from "./elemental-demo-day-testers";

/**
 * Demo Day invitation letters (Angpao, 2026-12-09). Service role only, after the
 * caller is checked (student page: the signed-in student; admin: requireAdmin; the
 * bot: the web's ELEMENTAL_QA_SECRET). Logs carry codes only.
 */

const ED = ELEMENTAL_EVENT_EDITION;
export const LETTER_ASSET_BUCKET = "hackathon-demo-day-letters";
const T = { letters: "elemental_demo_day_letters", settings: "elemental_demo_day_letter_settings", rsvps: "elemental_demo_day_rsvps", island: "elemental_members" } as const;
/** A claim older than this is free again (a bot that died mid-send). */
const CLAIM_MS = 10 * 60_000;
const MAX_ASSET_BYTES = 2 * 1024 * 1024;

const db = () => createAdminClient();

function fail(where: string, error: unknown): never {
  const code = (error as { code?: string } | null)?.code ?? "error";
  throw new Error(`[demo day letters] ${where} failed (${code})`);
}

export type LetterRow = {
  id: string;
  registration_member_id: string;
  number: number;
  school: string;
  full_name_th: string;
  team_name: string;
  version: number;
  issued_at: string;
  updated_at: string;
  sent_version: number;
  send_claimed_at: string | null;
  sent_at: string | null;
  send_outcome: "sent" | "closed" | "failed" | "no_discord" | null;
};

type SettingsRow = {
  signer_name: string;
  signer_title: string;
  org_name: string;
  contact: string;
  signature_path: string | null;
  stamp_path: string | null;
};

async function settingsRow(): Promise<SettingsRow | null> {
  const { data, error } = await db().from(T.settings).select("*").eq("edition", ED).maybeSingle();
  if (error) fail("settings", error);
  return (data as SettingsRow | null) ?? null;
}

export async function loadLetterSettings(): Promise<LetterSettings> {
  const r = await settingsRow();
  return {
    signerName: r?.signer_name ?? LETTER_DEFAULTS.signerName,
    signerTitle: r?.signer_title || LETTER_DEFAULTS.signerTitle,
    orgName: r?.org_name || LETTER_DEFAULTS.orgName,
    contact: r?.contact || LETTER_DEFAULTS.contact,
    hasSignature: Boolean(r?.signature_path),
    hasStamp: Boolean(r?.stamp_path),
  };
}

export type SettingsInput = Pick<LetterSettings, "signerName" | "signerTitle" | "orgName" | "contact">;

export async function saveLetterSettings(input: SettingsInput, adminId: string, now: Date = new Date()): Promise<void> {
  const clip = (s: string, n: number) => s.trim().slice(0, n);
  const { error } = await db()
    .from(T.settings)
    .upsert(
      {
        edition: ED,
        signer_name: clip(input.signerName, 120),
        signer_title: clip(input.signerTitle, 120),
        org_name: clip(input.orgName, 120) || LETTER_DEFAULTS.orgName,
        contact: clip(input.contact, 200) || LETTER_DEFAULTS.contact,
        updated_at: now.toISOString(),
        updated_by: adminId,
      },
      { onConflict: "edition" },
    );
  if (error) fail("save settings", error);
}

function imageType(bytes: Buffer): "image/png" | "image/jpeg" | null {
  if (bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  return null;
}

/** The signer's signature or the organisation's stamp, uploaded by an admin. */
export async function uploadLetterAsset(kind: "signature" | "stamp", bytes: Buffer, adminId: string, now: Date = new Date()): Promise<"ok" | "bad_image" | "too_big"> {
  if (bytes.length > MAX_ASSET_BYTES) return "too_big";
  if (!imageType(bytes)) return "bad_image";
  // It must really decode, at a sane size; stored re-encoded as a bounded PNG so every letter can draw it.
  let png: Buffer;
  try {
    const meta = await sharp(bytes, { limitInputPixels: 4000 * 4000 }).metadata();
    if (!meta.width || !meta.height) return "bad_image";
    png = await sharp(bytes, { limitInputPixels: 4000 * 4000 }).resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true }).png().toBuffer();
  } catch {
    return "bad_image";
  }
  const path = `${ED}/${kind}-${now.getTime()}-${randomUUID().slice(0, 8)}.png`;
  const bucket = db().storage.from(LETTER_ASSET_BUCKET);
  const { error: uploadError } = await bucket.upload(path, png, { contentType: "image/png", upsert: false });
  if (uploadError) fail("asset upload", uploadError);
  const old = (await settingsRow())?.[kind === "signature" ? "signature_path" : "stamp_path"] ?? null;
  const { error } = await db()
    .from(T.settings)
    .upsert({ edition: ED, [kind === "signature" ? "signature_path" : "stamp_path"]: path, updated_at: now.toISOString(), updated_by: adminId }, { onConflict: "edition" });
  if (error) fail("asset save", error);
  if (old && old !== path) await bucket.remove([old]).catch(() => undefined);
  return "ok";
}

async function download(path: string | null): Promise<Buffer | undefined> {
  if (!path) return undefined;
  const { data, error } = await db().storage.from(LETTER_ASSET_BUCKET).download(path);
  if (error || !data) return undefined;
  return Buffer.from(await data.arrayBuffer());
}

/**
 * Who signs the Elemental certificate: the same signer, title and signature
 * as the Demo Day letters, so Big sets them in one place. Kept for 5 minutes
 * per server; a missing image draws the certificate without one.
 */
let signerCache: { at: number; value: Promise<CertificateSigner> } | null = null;
export function loadCertificateSigner(now: number = Date.now()): Promise<CertificateSigner> {
  if (signerCache && now - signerCache.at < 5 * 60_000) return signerCache.value;
  const value = (async () => {
    const r = await settingsRow();
    const name = r?.signer_name?.trim() || CERT_SIGNER_FALLBACK.name;
    const title = r?.signer_title?.trim() ? `${r.signer_title.trim()} ${r.org_name?.trim() || LETTER_DEFAULTS.orgName}` : CERT_SIGNER_FALLBACK.title;
    const signature = await download(r?.signature_path ?? null);
    return { name, title, signature: signature ? new Uint8Array(signature) : null };
  })();
  signerCache = { at: now, value };
  value.catch(() => {
    signerCache = null;
  });
  return value;
}

/** Gives the student a letter (a new number) or updates theirs (same number; the version goes up when what it says changes). */
export async function issueLetter(student: { memberId: string; teamName: string }, school: string, fullNameTh: string, now: Date = new Date()): Promise<LetterRow> {
  const values = { school: school.trim(), full_name_th: fullNameTh.trim(), team_name: student.teamName.trim() };
  const { data: existing, error } = await db().from(T.letters).select("*").eq("edition", ED).eq("registration_member_id", student.memberId).maybeSingle();
  if (error) fail("letter", error);
  const row = existing as LetterRow | null;
  if (row) {
    if (row.school === values.school && row.full_name_th === values.full_name_th && row.team_name === values.team_name) return row;
    const { data, error: updateError } = await db()
      .from(T.letters)
      .update({ ...values, version: row.version + 1, updated_at: now.toISOString() })
      .eq("id", row.id)
      .select("*")
      .maybeSingle();
    if (updateError) fail("letter update", updateError);
    return data as LetterRow;
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: numbers, error: numberError } = await db().from(T.letters).select("number").eq("edition", ED);
    if (numberError) fail("letter numbers", numberError);
    const next = Math.max(LETTER_FIRST_NUMBER - 1, ...((numbers as { number: number }[] | null) ?? []).map((n) => n.number)) + 1;
    const { data, error: insertError } = await db()
      .from(T.letters)
      .insert({
        edition: ED,
        registration_member_id: student.memberId,
        number: next,
        ...values,
        version: 1,
        sent_version: 0,
        send_claimed_at: null,
        send_outcome: null,
        issued_at: now.toISOString(),
        updated_at: now.toISOString(),
      })
      .select("*")
      .maybeSingle();
    if (!insertError) return data as LetterRow;
    if ((insertError as { code?: string }).code !== "23505") fail("letter insert", insertError);
    // A second save from the same student made their letter a moment ago: that one stands.
    const mine = await loadLetter(student.memberId);
    if (mine) return mine;
    // Otherwise another student's letter took this number: take the next one.
  }
  throw new Error("[demo day letters] no free number");
}

export async function loadLetter(memberId: string): Promise<LetterRow | null> {
  const { data, error } = await db().from(T.letters).select("*").eq("edition", ED).eq("registration_member_id", memberId).maybeSingle();
  if (error) fail("letter", error);
  return (data as LetterRow | null) ?? null;
}

async function pdfFor(row: LetterRow | null): Promise<Buffer | null> {
  if (!row) return null;
  const [settings, raw] = await Promise.all([loadLetterSettings(), settingsRow()]);
  const [signature, stamp] = await Promise.all([download(raw?.signature_path ?? null), download(raw?.stamp_path ?? null)]);
  const content = letterContent({ number: row.number, issuedAt: new Date(row.issued_at), school: row.school, fullNameTh: row.full_name_th, teamName: row.team_name }, settings);
  return renderLetterPdf(content, { signature, stamp });
}

export async function letterPdfForMember(memberId: string): Promise<Buffer | null> {
  return pdfFor(await loadLetter(memberId));
}

/** The letter by id; with `version`, only if that is still its version (the bot draws exactly what it claimed). */
export async function letterPdfById(id: string, version?: number): Promise<Buffer | null> {
  const { data, error } = await db().from(T.letters).select("*").eq("id", id).eq("edition", ED).maybeSingle();
  if (error) fail("letter", error);
  const row = (data as LetterRow | null) ?? null;
  if (row && version !== undefined && row.version !== version) return null;
  return pdfFor(row);
}

export async function listLettersForAdmin(): Promise<LetterRow[]> {
  const { data, error } = await db().from(T.letters).select("*").eq("edition", ED);
  if (error) fail("letters", error);
  return ((data as LetterRow[] | null) ?? []).sort((x, y) => x.number - y.number);
}

export type DueLetter = { letterId: string; version: number; discordUserId: string };

/** Signed letters the bot should DM: newer than the copy sent, the student still coming and still wanting it, with Discord linked. */
export async function lettersDueForBot(now: Date = new Date()): Promise<DueLetter[]> {
  if (!lettersReady(await loadLetterSettings())) return [];
  const testers = await listTesters();
  const liveTesters = new Set(testers.map((t) => t.id));
  const [lettersRes, rsvpRes, islandRes, invitesRes] = await Promise.all([
    db().from(T.letters).select("*").eq("edition", ED),
    db().from(T.rsvps).select("registration_member_id, team_id, attending, letter_wanted").eq("edition", ED),
    db().from(T.island).select("registration_member_id, discord_user_id").eq("edition", ED),
    db().from("elemental_demo_day_invites").select("team_id").eq("edition", ED).is("revoked_at", null),
  ]);
  for (const r of [lettersRes, rsvpRes, islandRes, invitesRes]) if (r.error) fail("due", r.error);
  const liveTeams = new Set(((invitesRes.data as { team_id: string }[] | null) ?? []).map((i) => i.team_id));
  // Still coming, still wanting a letter, and their team still invited.
  const wanted = new Set(
    ((rsvpRes.data as { registration_member_id: string; team_id: string | null; attending: boolean; letter_wanted: boolean }[] | null) ?? [])
      .filter((r) => r.attending && r.letter_wanted && ((r.team_id !== null && liveTeams.has(r.team_id)) || liveTesters.has(r.registration_member_id)))
      .map((r) => r.registration_member_id),
  );
  const discord = new Map(
    ((islandRes.data as { registration_member_id: string | null; discord_user_id: string | null }[] | null) ?? [])
      .filter((m) => m.registration_member_id && m.discord_user_id)
      .map((m) => [m.registration_member_id as string, m.discord_user_id as string]),
  );
  // A test link's letter goes to the tester's own Discord, when given.
  for (const t of testers) if (t.discord_user_id) discord.set(t.id, t.discord_user_id);
  const fresh = (claimed: string | null) => claimed !== null && now.getTime() - new Date(claimed).getTime() < CLAIM_MS;
  return ((lettersRes.data as LetterRow[] | null) ?? [])
    .filter((l) => l.version > l.sent_version && !(l.send_outcome === "closed" && l.sent_version === l.version) && wanted.has(l.registration_member_id) && !fresh(l.send_claimed_at))
    .flatMap((l) => {
      const id = discord.get(l.registration_member_id);
      return id ? [{ letterId: l.id, version: l.version, discordUserId: id }] : [];
    });
}

/** Compare-and-set: true for exactly one sender of this version. */
export async function claimLetterSend(id: string, version: number, now: Date = new Date()): Promise<boolean> {
  const { data, error } = await db().from(T.letters).select("*").eq("id", id).eq("edition", ED).maybeSingle();
  if (error) fail("claim read", error);
  const row = data as LetterRow | null;
  if (!row || row.version !== version || row.sent_version >= version) return false;
  if (row.send_claimed_at && now.getTime() - new Date(row.send_claimed_at).getTime() < CLAIM_MS) return false;
  const q = db().from(T.letters).update({ send_claimed_at: now.toISOString() }).eq("id", id).eq("version", version);
  const { data: claimed, error: claimError } = await (row.send_claimed_at ? q.eq("send_claimed_at", row.send_claimed_at) : q.is("send_claimed_at", null)).select("id");
  if (claimError) fail("claim", claimError);
  return Boolean((claimed as unknown[] | null)?.length);
}

/** After the DM: sent and closed are final for this version; failed frees the claim to try again. */
export async function markLetterSent(id: string, version: number, outcome: "sent" | "closed" | "failed", now: Date = new Date()): Promise<void> {
  const patch =
    outcome === "failed"
      ? { send_claimed_at: null, send_outcome: "failed" }
      : { send_claimed_at: null, send_outcome: outcome, sent_version: version, sent_at: outcome === "sent" ? now.toISOString() : null };
  const { error } = await db().from(T.letters).update(patch).eq("id", id).eq("version", version);
  if (error) fail("mark", error);
}

export type AdminLetterRow = { memberId: string; number: number; studentName: string; school: string; teamName: string; status: LetterStatus };

/** Every letter for the admin page, with where it stands. */
export async function adminLetters(): Promise<AdminLetterRow[]> {
  const [letters, settings] = await Promise.all([listLettersForAdmin(), loadLetterSettings()]);
  if (!letters.length) return [];
  const ids = letters.map((l) => l.registration_member_id);
  const [islandRes, memberRes] = await Promise.all([
    db().from(T.island).select("registration_member_id, discord_user_id").eq("edition", ED).in("registration_member_id", ids),
    db().from("hackathon_event_registration_members").select("id, full_name").in("id", ids),
  ]);
  for (const r of [islandRes, memberRes]) if (r.error) fail("admin letters", r.error);
  const withDiscord = new Set(
    ((islandRes.data as { registration_member_id: string; discord_user_id: string | null }[] | null) ?? []).filter((m) => m.discord_user_id).map((m) => m.registration_member_id),
  );
  const names = new Map(((memberRes.data as { id: string; full_name: string | null }[] | null) ?? []).map((m) => [m.id, m.full_name ?? ""]));
  for (const t of await listTesters()) {
    names.set(t.id, `${t.full_name} (test)`);
    if (t.discord_user_id) withDiscord.add(t.id);
  }
  const ready = lettersReady(settings);
  return letters.map((l) => ({
    memberId: l.registration_member_id,
    number: l.number,
    studentName: l.full_name_th || names.get(l.registration_member_id) || "",
    school: l.school,
    teamName: l.team_name,
    status: letterStatus(l, ready, withDiscord.has(l.registration_member_id)),
  }));
}

/**
 * Whether real students on invited teams see the Demo Day card and form (Angpao,
 * 2026-12-09: nothing reaches students until he says). Closed unless staff open it on
 * the admin page, or the hosting sets ELEMENTAL_DEMO_DAY_STUDENTS=open. Test links
 * work either way.
 */
export async function studentsOpen(): Promise<boolean> {
  if (demoDayOpenToStudents()) return true;
  const { data, error } = await db().from(T.settings).select("students_open").eq("edition", ED).maybeSingle();
  if (error) fail("students open", error);
  return Boolean((data as { students_open?: boolean } | null)?.students_open);
}

export async function setStudentsOpen(open: boolean, adminId: string, now: Date = new Date()): Promise<void> {
  const { error } = await db()
    .from(T.settings)
    .upsert({ edition: ED, students_open: open, updated_at: now.toISOString(), updated_by: adminId }, { onConflict: "edition" });
  if (error) fail("set students open", error);
}
