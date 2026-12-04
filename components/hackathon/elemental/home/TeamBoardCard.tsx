"use client";

import { StickyNote } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { createClient } from "@/utils/supabase/client";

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
  otherAccount: {
    title: "เปิดบอร์ดด้วยบัญชี Discord",
    body: "ทีมของคุณมีบอร์ดแล้ว แต่บอร์ดผูกกับบัญชีที่เข้าด้วย Discord ไม่ใช่บัญชีที่ใช้อยู่ตอนนี้ ออกจากระบบแล้วเข้าใหม่ด้วย Discord ก็เปิดบอร์ดได้เลย",
    button: "ออกจากระบบ แล้วเข้าด้วย Discord",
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
 * otherAccount: the team has a board, but on the account that holds their
 * Discord; the popup signs them out and sends them to sign in with Discord.
 */
export function TeamBoardCard({
  href,
  discordConnected,
  discordAction,
  otherAccount = false,
}: {
  href: string | null;
  discordConnected: boolean;
  discordAction: ReactNode;
  otherAccount?: boolean;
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
  const copy = otherAccount ? BOARD_SETUP_COPY.otherAccount : discordConnected ? BOARD_SETUP_COPY.team : BOARD_SETUP_COPY.connect;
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
          <div>{otherAccount ? <SignInWithDiscord /> : discordAction}</div>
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

const SIGN_IN_WITH_DISCORD = `/login?next=${encodeURIComponent("/hackathon/elemental/home")}`;

/** Signs out of this account, then opens the sign-in page so they come back with Discord. */
function SignInWithDiscord() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await createClient()
          .auth.signOut()
          .catch(() => null);
        window.location.assign(SIGN_IN_WITH_DISCORD);
      }}
      className="inline-flex w-full items-center justify-center rounded-full px-6 py-3.5 text-base font-semibold disabled:opacity-60"
      style={{ backgroundColor: EL.flame, color: EL.flameWhite }}
    >
      {BOARD_SETUP_COPY.otherAccount.button}
    </button>
  );
}
