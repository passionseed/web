"use client";

import { useEffect } from "react";

import { tint } from "@/components/shift/theme/tokens";
import { ShiftPayment } from "@/components/shift/ShiftPayment";
import { DiscordIcon } from "@/components/shift/join/DiscordIcon";
import { DiscordSteps } from "@/components/shift/join/DiscordSteps";
import { ConnectDiscordButton } from "@/components/shift/join/ShiftJoinActions";
import { formatThaiDate, type ShiftCohort } from "@/lib/content/shift-cohort";
import type { ShiftApplicationInput } from "@/lib/shift/application";
import { tokenFromShiftJoinPath } from "@/lib/shift/joinLink";
import { applicantNeedsParent } from "@/lib/shift/parentConsent";

/**
 * After submit, only what is left to do: pay with the QR and send the slip in
 * LINE, then join Discord. The small print keeps the two things that would
 * otherwise strand someone: the parent's consent email, and a blank form for a
 * friend on the same phone.
 */

/** The personal /shift/join token inside the link the apply API returns. */
function joinTokenFrom(joinUrl: string | null): string | null {
  if (!joinUrl) return null;
  try {
    return tokenFromShiftJoinPath(new URL(joinUrl).pathname);
  } catch {
    return null;
  }
}

function DiscordStep({ cohort, token }: { cohort: ShiftCohort; token: string | null }) {
  return (
    <section className="mt-10 border-t pt-10" style={{ borderColor: tint("1f") }}>
      <h2 className="flex items-center justify-center gap-3 font-kodchasan text-xl font-semibold">
        <DiscordIcon className="h-7 w-7 shrink-0" />
        เข้าห้องเรียนใน Discord
      </h2>
      <p className="mt-2 leading-relaxed" style={{ color: tint("cc") }}>
        เริ่มเรียน {formatThaiDate(cohort.startDate)} {cohort.sessionTime} น.
      </p>
      {token ? (
        <>
          <div className="mt-5">
            <ConnectDiscordButton token={token} label="เข้าห้องเรียนด้วย Discord" />
          </div>
          <details className="mt-3 text-left">
            <summary className="min-h-12 cursor-pointer py-3 text-center text-sm font-semibold">
              ดูวิธีเข้า Discord
            </summary>
            <DiscordSteps />
          </details>
        </>
      ) : (
        <p className="mt-3 leading-relaxed">ใช้ลิงก์ส่วนตัวที่ทีมงานส่งให้</p>
      )}
    </section>
  );
}

export function ShiftApplyDone({
  cohort,
  values,
  joinUrl,
  onApplyAgain,
}: {
  cohort: ShiftCohort;
  values: ShiftApplicationInput;
  joinUrl: string | null;
  /** Starts a blank form for the next applicant. Absent after the round closes. */
  onApplyAgain?: () => void;
}) {
  // The form swaps for this screen in place; start reading from the top.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const nickname = values.nickname.trim();
  // Under 20 the parent also agrees from an emailed link (PDPA).
  const parentEmail = applicantNeedsParent(values.birthDate) ? values.parentEmail?.trim() || null : null;
  return (
    <div className="mx-auto max-w-md pb-10 text-center">
      <h1 className="site-h2">ได้รับใบสมัครแล้ว{nickname ? ` ${nickname}` : ""}</h1>

      {cohort.priceBaht > 0 && (
        <div className="mt-6">
          <ShiftPayment
            cohort={cohort}
            variant="payOnly"
            applicant={{
              nickname,
              fullName: values.fullName,
              igHandle: values.igHandle,
              parentContact: values.parentContact ?? undefined,
              joinUrl,
            }}
          />
        </div>
      )}

      <DiscordStep cohort={cohort} token={joinTokenFrom(joinUrl)} />

      <div className="mt-10 text-sm leading-relaxed" style={{ color: tint("b3") }}>
        {parentEmail && (
          <p className="break-words">
            ให้ผู้ปกครองกดยินยอมในอีเมลที่ส่งไป {parentEmail} ถ้าไม่เจอ ลองดู Spam หรือ Promotions
          </p>
        )}
        {onApplyAgain && (
          <button
            type="button"
            onClick={onApplyAgain}
            className="mt-2 inline-flex min-h-12 items-center font-semibold underline underline-offset-4"
          >
            สมัครให้อีกคน
          </button>
        )}
      </div>
    </div>
  );
}
