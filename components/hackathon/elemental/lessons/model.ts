import { DRIVE_ID_PATTERN, YOUTUBE_ID_PATTERN, type Lesson, type LessonGroup } from "@/lib/elemental/web/lessons";
import type { LessonViewer } from "@/lib/elemental/web/learn-actions";

/** Where the lessons live. */
export const LEARN_PATH = "/hackathon/island/learn";
export const ISLAND_PATH = "/hackathon/island";

/**
 * A path with ?edition= kept when it is not the event's own edition, so a
 * rehearsal viewer stays in the rehearsal edition from page to page.
 */
export function withEdition(path: string, edition: string, eventEdition: string): string {
  return edition === eventEdition ? path : `${path}?${new URLSearchParams({ edition }).toString()}`;
}

/** A lesson's player path. */
export function lessonPath(lessonId: string): string {
  return `${LEARN_PATH}/${encodeURIComponent(lessonId)}`;
}

/** The parts the viewer has saved for a lesson, as currentPart wants them. */
export function savedParts(viewer: LessonViewer, lessonId: string): number[] {
  return viewer.progress[lessonId]?.parts.map((p) => p.part) ?? [];
}

/** One section of the lesson list: a workshop's lessons, or (group null) the ones in no workshop. */
export interface LessonSection {
  group: LessonGroup | null;
  lessons: Lesson[];
}

/**
 * The lessons split by workshop, in the groups' order, each keeping the
 * lessons' own order. Lessons in no group come last, in one unheaded section;
 * a group with none of these lessons is left out.
 */
export function lessonSections(lessons: readonly Lesson[], groups: readonly LessonGroup[]): LessonSection[] {
  const placed = new Set<string>();
  const sections: LessonSection[] = [];
  for (const group of groups) {
    const ids = new Set(group.lessonIds);
    const own = lessons.filter((l) => ids.has(l.id) && !placed.has(l.id));
    own.forEach((l) => placed.add(l.id));
    if (own.length > 0) sections.push({ group, lessons: own });
  }
  const rest = lessons.filter((l) => !placed.has(l.id));
  if (rest.length > 0) sections.push({ group: null, lessons: rest });
  return sections;
}

/** The parts of a lesson that end in a stop. */
export function stopCount(lesson: Lesson): number {
  return lesson.parts.filter((p) => p.stop !== null).length;
}

export type LessonListStatus =
  | { kind: "finished" }
  | { kind: "progress"; done: number; total: number }
  | { kind: "new" };

/** What a lesson card says for this viewer. Watchers have no saved progress, so every lesson is new to them. */
export function lessonStatus(lesson: Lesson, viewer: LessonViewer): LessonListStatus {
  const progress = viewer.progress[lesson.id];
  if (progress?.finished) return { kind: "finished" };
  const stops = new Set(lesson.parts.flatMap((p, i) => (p.stop ? [i] : [])));
  const done = (progress?.parts ?? []).filter((p) => stops.has(p.part)).length;
  return done > 0 ? { kind: "progress", done, total: stops.size } : { kind: "new" };
}

/**
 * The privacy-enhanced embed URL for a clip, or null when the id is missing
 * (the clip is still TODO) or not a YouTube id. start and end (whole seconds)
 * play one stretch of a longer video.
 */
export function clipUrl(youtubeId: string | null | undefined, start?: number, end?: number): string | null {
  if (!youtubeId || !YOUTUBE_ID_PATTERN.test(youtubeId)) return null;
  const params = new URLSearchParams({ rel: "0", playsinline: "1", modestbranding: "1" });
  if (start !== undefined && Number.isInteger(start) && start > 0) params.set("start", String(start));
  if (end !== undefined && Number.isInteger(end) && end > (start ?? 0)) params.set("end", String(end));
  return `https://www.youtube-nocookie.com/embed/${youtubeId}?${params.toString()}`;
}

/**
 * Drive's embeddable player for a Drive file, or null when the id is missing
 * or not a Drive file id. The file must be shared "anyone with the link".
 */
export function driveClipUrl(driveId: string | undefined): string | null {
  if (!driveId || !DRIVE_ID_PATTERN.test(driveId)) return null;
  return `https://drive.google.com/file/d/${driveId}/preview`;
}

/**
 * A lesson card's picture: the lesson's own thumbnail, else the first part's
 * YouTube thumbnail, else null (the card shows a plain placeholder).
 */
export function lessonThumbnail(lesson: Lesson): string | null {
  if (lesson.thumbnail) return lesson.thumbnail;
  const youtubeId = lesson.parts[0]?.youtubeId;
  if (youtubeId && YOUTUBE_ID_PATTERN.test(youtubeId)) return `https://i.ytimg.com/vi/${youtubeId}/mqdefault.jpg`;
  return null;
}

/** The OAuth return URL that brings the viewer back to `next` (0.0.0.0 and [::] become localhost, where the PKCE cookie lives). */
export function learnCallbackUrl(origin: string, next: string): string {
  const url = new URL("/auth/callback", origin);
  if (url.hostname === "0.0.0.0" || url.hostname === "[::]") url.hostname = "localhost";
  url.searchParams.set("next", next.startsWith(LEARN_PATH) ? next : LEARN_PATH);
  return url.toString();
}
