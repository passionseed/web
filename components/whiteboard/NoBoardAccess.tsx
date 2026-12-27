import Link from "next/link";

import { SwitchToDiscordButton } from "@/components/auth/SwitchToDiscordButton";

import { WB_FONT_VARS } from "./fonts";
import "./whiteboard.css";

/**
 * The board exists but the signed-in account can't open it. Students most
 * often hit this signed in with Google while their team access sits on the
 * account they made with Discord, so say which account is signed in and offer
 * the switch, instead of a bare 404. Dressed like the board (paper, ink, a
 * card with a hairline), so it reads as part of the whiteboard.
 */
export function NoBoardAccess({ email, next }: { email: string | null; next: string }) {
  return (
    <main
      className={`wb-theme flex min-h-[100dvh] items-center justify-center px-4 py-12 ${WB_FONT_VARS}`}
      style={{ background: "var(--wb-board-bg)", color: "var(--wb-text)" }}
    >
      <div
        className="w-full max-w-md space-y-5 rounded-xl border p-6"
        style={{ background: "var(--wb-card)", borderColor: "var(--wb-rule)" }}
      >
        <div className="space-y-2">
          <h1 className="text-xl font-semibold leading-snug">บัญชีนี้เปิดบอร์ดนี้ไม่ได้</h1>
          <p className="leading-relaxed" style={{ color: "var(--wb-text-mid)" }}>
            {email ? (
              <>
                ตอนนี้เข้าอยู่ด้วย <span className="font-medium" style={{ color: "var(--wb-text)" }}>{email}</span>{" "}
                ซึ่งยังไม่ได้อยู่ในบอร์ดนี้
              </>
            ) : (
              "บัญชีที่เข้าอยู่ตอนนี้ยังไม่ได้อยู่ในบอร์ดนี้"
            )}
          </p>
          <p className="leading-relaxed" style={{ color: "var(--wb-text-mid)" }}>
            ถ้าเข้าทีมด้วย Discord ให้เข้าด้วย Discord บัญชีนั้นแทน
          </p>
        </div>
        <SwitchToDiscordButton
          next={next}
          className="wb-btn wb-btn--solid inline-flex min-h-11 w-full items-center justify-center px-5 py-3 text-base font-semibold disabled:opacity-60"
        />
        <p className="wb-soft text-sm leading-relaxed">
          ถ้า Discord ในเครื่องนี้เป็นของคนอื่น ออกจากระบบที่ discord.com ก่อน แล้วค่อยกดปุ่ม
        </p>
        <Link href="/" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">
          กลับหน้าแรก
        </Link>
      </div>
    </main>
  );
}
