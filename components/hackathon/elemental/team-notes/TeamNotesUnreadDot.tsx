"use client";

import { useEffect, useState } from "react";

import { TEAM_NOTES_COPY as C } from "@/lib/hackathon/elemental/team-notes";

/**
 * A small, quiet "new note from staff" link on an Elemental team's whiteboard
 * (HAC-118). Self-contained so the whiteboard only mounts it: it asks
 * /api/hackathon/elemental/team-notes/unread once on open, when the tab comes
 * back into view, and every few minutes, and renders nothing unless the
 * signed-in student has unread team notes. Staff, other boards and errors
 * render nothing. It never sees a note's text.
 */

const EVERY_MS = 3 * 60_000;

type Unread = { unread: number; href?: string };

export function TeamNotesUnreadDot({ boardId }: { boardId: string }) {
  const [state, setState] = useState<Unread>({ unread: 0 });

  useEffect(() => {
    let alive = true;
    let stopped = false;
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await fetch(`/api/hackathon/elemental/team-notes/unread?board=${encodeURIComponent(boardId)}`, { cache: "no-store" });
        const json = (await res.json()) as Unread & { href?: unknown };
        if (!alive) return;
        // Anyone the server clearly says nothing to (not on this team) is never asked again this visit;
        // a failed answer (503) is asked again later.
        if (res.ok && typeof json.href !== "string") stopped = true;
        setState({ unread: Number(json.unread) || 0, href: typeof json.href === "string" ? json.href : undefined });
      } catch {
        // Quiet: a dot is never worth an error on the board.
      }
    };
    void load();
    const timer = setInterval(() => !stopped && void load(), EVERY_MS);
    const onVisible = () => !stopped && document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [boardId]);

  if (!state.href || state.unread < 1) return null;
  return (
    <a
      href={state.href}
      target="_blank"
      rel="noopener"
      lang="th"
      // Above the whiteboard's bottom toolbar (.wb-bar-wrap sits at --wb-bottom), never over it.
      style={{ bottom: "calc(var(--wb-bottom, 16px) + 72px)" }}
      className="fixed left-1/2 z-[4] flex -translate-x-1/2 items-center gap-2 rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-[13px] text-neutral-800 shadow-sm"
    >
      <span aria-hidden className="h-2 w-2 rounded-full bg-[#ec6424]" />
      {C.unreadDot(state.unread)}
    </a>
  );
}
