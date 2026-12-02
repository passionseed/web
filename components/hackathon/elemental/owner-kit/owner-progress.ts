import { ownerRolesSummary, type OwnerRoles } from "@/lib/hackathon/elemental/owner-confirm";
import { mentorCellsSummary } from "@/lib/hackathon/elemental/owner-mentor";
import { ownerUploadSlot, type OwnerUploadSlot } from "@/lib/hackathon/elemental/owner-upload";

/**
 * What an owner has done and what's left, shared by the owner kit (signed
 * link) and the owner home (email login), and which section each one opens
 * first. Pure and client-safe: no server imports.
 */

/** File kinds in an org's upload folder, by extension. */
export const VIDEO = /\.(mp4|mov|m4v|webm|3gp)$/i;
export const IMAGE = /\.(jpe?g|png|webp|heic|heif)$/i;

export const countClips = (keys: readonly string[]) => keys.filter((k) => VIDEO.test(k)).length;

/** Photos of the place: images not sent through the portrait or logo slot. */
export const placeImages = <T extends { key: string }>(files: readonly T[]) => files.filter((f) => IMAGE.test(f.key) && !ownerUploadSlot(f.key));

/** Which of the portrait and logo have arrived, from stored keys. */
export type PhotosSent = Record<OwnerUploadSlot, boolean>;
export function photosSent(keys: readonly string[], before: PhotosSent = { portrait: false, logo: false }): PhotosSent {
  const out = { ...before };
  for (const k of keys) {
    const slot = ownerUploadSlot(k);
    if (slot) out[slot] = true;
  }
  return out;
}

/** The portrait and logo item is done once both are in. */
export const photosDone = (p: PhotosSent) => p.portrait && p.logo;

/** "รูปคนเล่า ✓ · โลโก้ยังไม่ได้ส่ง", the photos line on the kit and the home. */
export function photosLine(p: PhotosSent): string {
  if (photosDone(p)) return "ได้รับรูปคนเล่าและโลโก้แล้ว เปลี่ยนได้";
  if (!p.portrait && !p.logo) return "รูปหน้าตรงของคนเล่า 1 รูป และโลโก้องค์กร";
  return p.portrait ? "รูปคนเล่า ✓ · โลโก้ยังไม่ได้ส่ง" : "โลโก้ ✓ · รูปคนเล่ายังไม่ได้ส่ง";
}

/** The roles in one line, like ownerChoicesLine (owner-register), which a client component can't import. */
export const rolesLine = (roles: OwnerRoles) => ownerRolesSummary(roles).join(" · ") || "ยังไม่ได้เลือก";

export const clipsSentLine = (clips: number) => `ส่งแล้ว ${clips} คลิป ส่งเพิ่มได้`;

/** The problem clip is on the list until they untick it: the confirm form starts with it ticked. */
export const clipAsked = (roles: OwnerRoles | null | undefined) => roles?.clip ?? true;

/** The mentor line on both pages: hours picked, bookings waiting, staff approval. */
export function mentorStatusLine(m: { cells: readonly string[]; waiting: number; awaitingApproval: boolean }): string {
  return [
    mentorCellsSummary(m.cells),
    m.waiting > 0 ? `มีนัดรอคุณรับ ${m.waiting} นัด` : null,
    m.cells.length > 0 && m.awaitingApproval ? "รอทีมงานยืนยัน" : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export type OwnerKitFold = "confirm" | "upload";

/**
 * The owner kit section open on arrival; the rest start closed (Big,
 * 2026-12-01: not one long page). A signed link that isn't confirmed opens
 * the confirm form, the one thing the 6 Dec owner email waits on. Confirmed
 * with the clip still to send opens the upload. A broken link opens the
 * fallback (send by LINE). Reference sections stay closed, except the
 * filming guide (ownerKitGuideOpen).
 */
export function ownerKitOpenFold(s: {
  signed: boolean;
  linkBroken: boolean;
  /** The saved roles; null when they haven't confirmed. */
  roles: OwnerRoles | null;
  clips: number;
  uploadsOpen: boolean;
}): OwnerKitFold | null {
  if (!s.signed) return s.linkBroken ? "upload" : null;
  if (!s.roles) return "confirm";
  if (s.roles.clip && s.clips === 0 && s.uploadsOpen) return "upload";
  return null;
}

/**
 * Whether the filming guide (02, #clip) also starts open, next to the confirm
 * form or the upload: on a signed link while the clip is on their list
 * (ticked by default before they confirm) and none has arrived. Closed, the
 * page read as if there were no filming guide at all (2026-12-01). Waiting
 * for staff approval doesn't close it: they can film meanwhile.
 */
export function ownerKitGuideOpen(s: { signed: boolean; roles: OwnerRoles | null; clips: number }): boolean {
  return s.signed && clipAsked(s.roles) && s.clips === 0;
}

export type OwnerHomeItem = "choices" | "clip" | "mentor" | "photos";

/**
 * The owner home item open on arrival, one at most: their choices until they
 * confirm, then student bookings waiting for them, then a clip not yet sent,
 * then the portrait and logo, then mentor hours not yet picked.
 */
export function ownerHomeOpenItem(s: {
  roles: OwnerRoles | null;
  clips: number;
  uploadsOpen: boolean;
  mentorCells: number;
  mentorWaiting: number;
  /** Which of the portrait and logo have arrived; left out, that item never opens itself. */
  photos?: PhotosSent;
}): OwnerHomeItem | null {
  if (!s.roles) return "choices";
  if (s.roles.mentor && s.mentorWaiting > 0) return "mentor";
  if (s.roles.clip && s.clips === 0 && s.uploadsOpen) return "clip";
  if (s.photos && !photosDone(s.photos) && s.uploadsOpen) return "photos";
  if (s.roles.mentor && s.mentorCells === 0) return "mentor";
  return null;
}
