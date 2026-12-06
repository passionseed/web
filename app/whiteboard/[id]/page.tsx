import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { NoBoardAccess } from "@/components/whiteboard/NoBoardAccess";
import { WhiteboardRoom } from "@/components/whiteboard/WhiteboardRoom";
import { ELEMENT_ID } from "@/lib/shift-island/canvas-link";
import { getViewer, openBoard } from "@/lib/supabase/whiteboards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Whiteboard | PassionSeed",
  robots: { index: false, follow: false },
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function WhiteboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ template?: string | string[]; focus?: string | string[]; comment?: string | string[] }>;
}) {
  const { id } = await params;
  const { template, focus, comment } = await searchParams;
  // ?focus=<element id> (the SHIFT High island's canvas links): only an id that looks like Excalidraw's.
  const focusId = typeof focus === "string" && ELEMENT_ID.test(focus) ? focus : null;
  // ?comment=1 opens the board ready to place a comment (the Elemental bot's staff link).
  const startComment = comment === "1";
  // Signing in comes back to the same element, and to comment mode.
  const query = new URLSearchParams();
  if (focusId) query.set("focus", focusId);
  if (startComment) query.set("comment", "1");
  const qs = query.toString();
  const back = `/whiteboard/${id}${qs ? `?${qs}` : ""}`;
  if (!UUID.test(id)) {
    // Same order as before: signed-out visitors are sent to sign in first.
    if (!(await getViewer())) redirect(`/login?next=${encodeURIComponent(back)}`);
    notFound();
  }
  const opened = await openBoard(id);
  if (opened === "signin") redirect(`/login?next=${encodeURIComponent(back)}`);
  if (!opened) notFound();
  if ("denied" in opened) return <NoBoardAccess email={opened.email} next={back} />;
  const { viewer, board } = opened;

  return (
    <WhiteboardRoom
      board={board}
      me={{ id: viewer.id, name: viewer.name, avatarUrl: viewer.avatarUrl, isAdmin: viewer.isAdmin }}
      templateId={typeof template === "string" ? template : null}
      focusId={focusId}
      startComment={startComment}
    />
  );
}
