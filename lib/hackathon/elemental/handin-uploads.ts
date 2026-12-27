/**
 * Files for the Elemental hand-in (Angpao, 2026-12-10): a video, a cover image
 * and 1 to 4 screenshots, uploaded from the browser straight to Backblaze B2
 * with a presigned PUT. The server only ever signs keys under the team's own
 * prefix, and on save accepts only such keys (or URLs already on the team's
 * hand-in), so a team can't point its entry at someone else's file.
 */

export type HandInUploadKind = "video" | "cover" | "screenshot";

const IMAGE_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

export const HANDIN_UPLOADS: Record<HandInUploadKind, { maxBytes: number; types: Record<string, string>; labelTh: string }> = {
  video: { maxBytes: 500 * 1024 * 1024, types: { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" }, labelTh: "คลิป MP4, MOV หรือ WebM ไม่เกิน 500 MB" },
  cover: { maxBytes: 5 * 1024 * 1024, types: IMAGE_TYPES, labelTh: "รูป JPG, PNG หรือ WebP ไม่เกิน 5 MB" },
  screenshot: { maxBytes: 5 * 1024 * 1024, types: IMAGE_TYPES, labelTh: "รูป JPG, PNG หรือ WebP ไม่เกิน 5 MB" },
};

export function isHandInUploadKind(v: unknown): v is HandInUploadKind {
  return v === "video" || v === "cover" || v === "screenshot";
}

/** File endings for each allowed type. A type's own ending comes from HANDIN_UPLOADS; these are the extra spellings. */
const EXTRA_ENDINGS: Record<string, string> = { jpeg: "image/jpeg", m4v: "video/mp4", qt: "video/quicktime" };

/**
 * The content type to upload a file as. Browsers take the type from the
 * computer's own list, and some Windows PCs have none for .mov (or report
 * something else), so a file with an allowed ending counts as that type.
 */
export function uploadContentType(kind: HandInUploadKind, file: { type: string; name: string }): string {
  const types = HANDIN_UPLOADS[kind].types;
  if (types[file.type]) return file.type;
  const ending = /\.([a-z0-9]{2,5})$/i.exec(file.name)?.[1]?.toLowerCase() ?? "";
  const byEnding = Object.keys(types).find((t) => types[t] === ending) ?? EXTRA_ENDINGS[ending];
  return byEnding && types[byEnding] ? byEnding : file.type;
}

/** The file picker's filter: the allowed types and their endings, so a PC that doesn't know a type still shows the file. */
export function uploadAccept(kind: HandInUploadKind): string {
  const types = HANDIN_UPLOADS[kind].types;
  const endings = [...Object.values(types), ...Object.keys(EXTRA_ENDINGS).filter((e) => types[EXTRA_ENDINGS[e]])];
  return [...Object.keys(types), ...endings.map((e) => `.${e}`)].join(",");
}

/** Why a file can't be uploaded, in Thai, or null when it can. */
export function uploadProblem(kind: HandInUploadKind, contentType: string, size: number): string | null {
  const rule = HANDIN_UPLOADS[kind];
  if (!rule.types[contentType]) return `ไฟล์นี้ใช้ไม่ได้ ใช้${rule.labelTh}`;
  if (!Number.isSafeInteger(size) || size <= 0) return "ไฟล์ว่างหรืออ่านไม่ได้";
  if (size > rule.maxBytes) return `ไฟล์ใหญ่เกินไป ใช้${rule.labelTh}`;
  return null;
}

/** Every file of one team's hand-in lives under this prefix. */
export function handInPrefix(eventSlug: string, teamKey: string): string {
  const safe = (s: string) => s.replace(/[^a-zA-Z0-9-]/g, "-");
  return `hackathon/elemental/handins/${safe(eventSlug)}/${safe(teamKey)}/`;
}

export function handInUploadKey(prefix: string, kind: HandInUploadKind, contentType: string, id: string): string {
  return `${prefix}${kind}-${id}.${HANDIN_UPLOADS[kind].types[contentType]}`;
}

/**
 * What a ref from the form points at: a key the team just uploaded under its
 * own prefix for this kind, or a URL already saved on its hand-in. Anything
 * else is refused.
 */
export function resolveRef(
  ref: string,
  prefix: string,
  kind: HandInUploadKind,
  saved: readonly (string | null | undefined)[],
): { kind: "saved"; url: string } | { kind: "new"; key: string } | null {
  if (!ref) return null;
  if (saved.some((u) => u && u === ref)) return { kind: "saved", url: ref };
  const rest = ref.startsWith(prefix) ? ref.slice(prefix.length) : null;
  if (rest === null || !new RegExp(`^${kind}-[a-zA-Z0-9-]{8,64}\\.[a-z0-9]{2,4}$`).test(rest)) return null;
  return { kind: "new", key: ref };
}
