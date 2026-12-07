"use client";

import dynamic from "next/dynamic";

import { TeamNotesUnreadDot } from "@/components/hackathon/elemental/team-notes/TeamNotesUnreadDot";
import type { WhiteboardDetail } from "@/lib/supabase/whiteboards";

// Excalidraw touches window on import, so it only loads in the browser.
const WhiteboardCanvas = dynamic(() => import("./WhiteboardCanvas"), {
  ssr: false,
  loading: () => (
    <div role="status" className="fixed inset-0 flex items-center justify-center bg-[#f5f5f3] text-sm text-[#4c5078]">
      กำลังเปิดบอร์ด · Opening board
    </div>
  ),
});

export function WhiteboardRoom(props: {
  board: WhiteboardDetail;
  me: { id: string; name: string; avatarUrl: string | null; isAdmin?: boolean };
  templateId?: string | null;
  /** An element to scroll to once the board loads (/whiteboard/<id>?focus=<element>). */
  focusId?: string | null;
}) {
  return (
    <>
      <WhiteboardCanvas {...props} />
      {/* Elemental team boards only; renders nothing anywhere else (HAC-118). */}
      <TeamNotesUnreadDot boardId={props.board.id} />
    </>
  );
}
