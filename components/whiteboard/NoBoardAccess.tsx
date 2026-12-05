import Link from "next/link";

import { SwitchToDiscordButton } from "@/components/auth/SwitchToDiscordButton";

/**
 * The board exists but the signed-in account can't open it. Students most
 * often hit this signed in with Google while their team access sits on the
 * account they made with Discord, so say which account is signed in and offer
 * the switch, instead of a bare 404.
 */
export function NoBoardAccess({ email, next }: { email: string | null; next: string }) {
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-background px-6 py-12 text-foreground">
      <div className="w-full max-w-md space-y-5">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold">บัญชีนี้เปิดบอร์ดนี้ไม่ได้</h1>
          <p className="text-muted-foreground">
            {email ? (
              <>
                ตอนนี้เข้าอยู่ด้วย <span className="font-medium text-foreground">{email}</span> ซึ่งยังไม่ได้อยู่ในบอร์ดนี้
              </>
            ) : (
              "บัญชีที่เข้าอยู่ตอนนี้ยังไม่ได้อยู่ในบอร์ดนี้"
            )}
          </p>
          <p className="text-muted-foreground">ถ้าเข้าทีมด้วย Discord ให้เข้าด้วย Discord บัญชีนั้นแทน</p>
          <p className="text-sm text-muted-foreground">
            This board isn&apos;t shared with the account you&apos;re signed in with. If you joined your team with Discord, sign in with Discord.
          </p>
        </div>
        <SwitchToDiscordButton
          next={next}
          className="inline-flex w-full items-center justify-center rounded-full bg-primary px-6 py-3 text-base font-semibold text-primary-foreground disabled:opacity-60"
        />
        <p className="text-sm text-muted-foreground">ถ้า Discord ในเครื่องนี้เป็นของคนอื่น ออกจากระบบที่ discord.com ก่อน แล้วค่อยกดปุ่ม</p>
        <Link href="/" className="inline-block text-sm underline underline-offset-4">
          กลับหน้าแรก
        </Link>
      </div>
    </main>
  );
}
