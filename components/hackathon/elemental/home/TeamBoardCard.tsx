"use client";

import { StickyNote } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { BOARD_COPY } from "@/lib/elemental/board/copy";

import { StepCardBody, stepCardFrame } from "./StepCardBody";

// [TH-REVIEW] DRAFT copy for the popup (Angpao, 2026-12-04).
export const BOARD_SETUP_COPY = {
  connect: {
    title: "ตั้งค่า Discord ก่อนนะ",
    body: "ไวท์บอร์ดของทีมเปิดคู่กับห้องทีมใน Discord เชื่อม Discord ให้เสร็จก่อน แล้วบอร์ดของทีมจะขึ้นที่นี่เอง",
  },
  team: {
    title: "ทีมยังไม่มีห้องใน Discord",
    body: "บอร์ดจะเปิดให้ทันทีที่ทีมมีห้องใน Discord เข้า Discord แล้วตั้งทีมให้เรียบร้อย บอร์ดของทีมจะขึ้นที่นี่เอง",
  },
  later: "ไว้ทีหลัง",
} as const;

/**
 * The team's own whiteboard, straight under the guidebook (Angpao,
 * 2026-12-04). With a board it is a link that opens it; the bot keeps who is
 * on a board in step with the team channel, so only the team gets one.
 * Without a board yet (Discord not set up, or the team has no room yet) the
 * card still shows, and asks them to set Discord up first in a popup whose
 * button is the home's own Discord action (connect, or open Discord).
 */
export function TeamBoardCard({
  href,
  discordConnected,
  discordAction,
}: {
  href: string | null;
  discordConnected: boolean;
  discordAction: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const content = { icon: StickyNote, title: "ไวท์บอร์ดของทีม", body: BOARD_COPY.use.quote, link: "เปิดไวท์บอร์ด" };
  const frame = stepCardFrame();
  if (href) {
    return (
      <Link href={href} className={frame.className} style={frame.style}>
        <StepCardBody {...content} />
      </Link>
    );
  }
  const copy = discordConnected ? BOARD_SETUP_COPY.team : BOARD_SETUP_COPY.connect;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={frame.className} style={frame.style} aria-haspopup="dialog">
        <StepCardBody {...content} />
      </button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent className="max-w-md rounded-2xl border-0" style={{ backgroundColor: EL.cream, color: EL.ink }}>
          <AlertDialogHeader>
            <AlertDialogTitle style={{ fontFamily: EL_FONT.display, fontWeight: 300 }} className="text-2xl">
              {copy.title}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm" style={{ color: EL.inkSoft }}>
              {copy.body}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div>{discordAction}</div>
          <AlertDialogFooter>
            <AlertDialogCancel className="w-full rounded-full border-0 bg-transparent" style={{ color: EL.inkSoft }}>
              {BOARD_SETUP_COPY.later}
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
