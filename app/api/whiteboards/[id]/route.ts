import { NextResponse } from "next/server";

import { safeServerError } from "@/lib/security/route-guards";
import type { BoardEl } from "@/lib/elemental/board/layout";
import { teamFrameIdsIn } from "@/lib/elemental/board/layout";
import { guardSave, idsToLoad } from "@/lib/elemental/board/save-guard";
import { teamBoardLock } from "@/lib/supabase/shift-high-teams";
import { deleteBoard, loadElements, patchBoard, removeMember } from "@/lib/supabase/whiteboards";
import { compactElements } from "@/lib/whiteboard/compact";
import { MAX_ELEMENTS, patchBoardSchema, stampAuthor } from "@/lib/whiteboard/core";
import { guardBoard, readJson } from "@/lib/whiteboard/route-guard";
import { isOverloadError, SAVE_RETRY_AFTER_S, SAVE_TIMEOUT_MS } from "@/lib/whiteboard/save-retry";
import { createServiceRoleClient } from "@/utils/supabase/server";

type Params = { params: Promise<{ id: string }> };

/**
 * Saves a board. Editors send changed elements (merged server-side) and
 * thumbnails; only the owner renames or changes link access.
 */
export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const parsed = patchBoardSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid change" }, { status: 422 });
  }
  const patch = parsed.data;
  const ownerOnly = patch.title !== undefined || patch.linkAccess !== undefined;
  const guard = await guardBoard(id, ownerOnly ? "manage" : "edit");
  if (!guard.ok) return guard.response;

  // Give up well inside Vercel's 10 s limit: a quick 503 frees the function and tells the
  // browser to back off, where hanging held a connection until the platform killed it.
  const signal = AbortSignal.timeout(SAVE_TIMEOUT_MS);
  try {
    // The server, not the client, says who last changed each element. Postgres answers with
    // what it kept differently or left out, so the saver's browser can put its copy right.
    // Strokes and lines are slimmed first (compact.ts): the same drawing, a fraction of the bytes.
    let elements = patch.elements && compactElements(stampAuthor(patch.elements, guard.viewer.id));
    // An Elemental team board's layout is fixed: whatever this save did to it is put back first (lib/elemental/board/layout.ts).
    let layoutFixes: unknown[] = [];
    if (elements?.length) {
      const frameIds = teamFrameIdsIn(elements as { id?: unknown; frameId?: unknown }[]);
      if (frameIds.length) {
        const incoming = elements as unknown as BoardEl[];
        const frames = (await loadElements(id, frameIds, signal)) as BoardEl[];
        const saved = (await loadElements(id, idsToLoad(frames, incoming), signal)) as BoardEl[];
        const guarded = guardSave(new Map(saved.map((el) => [el.id, el])), incoming);
        // Stamp again: a layout fix is a copy of the stored piece, so it still names whoever
        // saved it before, and Postgres reads the saver (and their rights) from updatedBy.
        elements = stampAuthor(guarded.elements, guard.viewer.id) as unknown as typeof elements;
        layoutFixes = guarded.corrected;
        if ((elements?.length ?? 0) > MAX_ELEMENTS) {
          return NextResponse.json({ error: "Too many elements" }, { status: 422 });
        }
      }
    }
    const result = await patchBoard(id, elements ? { ...patch, elements } : patch, signal);
    // Postgres's own corrections win where both name an element: they are what it kept.
    const settled = new Set(result.corrected.map((el) => (el as { id?: string }).id));
    const corrected = [...result.corrected, ...layoutFixes.filter((el) => !settled.has((el as { id: string }).id))];
    return NextResponse.json({ ok: true, ...result, corrected });
  } catch (error) {
    if (signal.aborted || isOverloadError(error)) {
      console.warn("Board save gave up: database busy", { board: id, aborted: signal.aborted });
      return NextResponse.json(
        { error: "The board is busy, saving again shortly" },
        { status: 503, headers: { "Retry-After": String(SAVE_RETRY_AFTER_S) } },
      );
    }
    return safeServerError("Failed to save board", error);
  }
}

/** The owner deletes the board; anyone else leaves it. */
export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  const guard = await guardBoard(id, "view");
  if (!guard.ok) return guard.response;
  try {
    // A SHIFT High team board lives as long as its team; teammates leave it by leaving the team (PS-343).
    const locked = await teamBoardLock(
      createServiceRoleClient(),
      id,
      guard.role === "owner" ? { kind: "delete-board" } : { kind: "member", userId: guard.viewer.id },
    );
    if (locked) return NextResponse.json({ error: locked }, { status: 409 });
    if (guard.role === "owner") await deleteBoard(id);
    else await removeMember(id, guard.viewer.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return safeServerError("Failed to remove board", error);
  }
}
