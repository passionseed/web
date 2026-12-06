"use client";

import { useState } from "react";

import { RULE } from "@/components/hackathon/elemental/owner-kit/kit-ui";
import { Notice } from "@/components/hackathon/mentor/mentor-ui";
import { EL } from "@/components/hackathon/poster/elemental/brand";
import { pendingLine, type CalendarState } from "@/lib/hackathon/elemental/mentor-calendar-sync";

/**
 * The Google Calendar box on the mentor's dashboard. Not connected: one
 * button to connect. Connected: what is out of date (talks not saved yet,
 * changed, or cancelled and still in the calendar) and one button that fixes
 * all three. Draws nothing while the Google keys are not set on the server.
 */

/** What the address says after the round trip to Google (?calendar=...). */
export type ConnectResult = "connected" | "denied" | "failed";

const RESULT_TEXT: Record<ConnectResult, { tone: "done" | "error"; text: string }> = {
  connected: { tone: "done", text: "เชื่อม Google Calendar แล้ว" },
  denied: { tone: "error", text: "ยังไม่ได้เชื่อม เพราะยังไม่ได้อนุญาตให้ใช้ปฏิทิน ลองเชื่อมอีกครั้งแล้วกดอนุญาต" },
  failed: { tone: "error", text: "เชื่อม Google Calendar ไม่สำเร็จ ลองอีกครั้ง" },
};

const SYNC_ERROR: Record<string, string> = {
  partial: "บางนัดยังบันทึกไม่ได้ ลองกดอัปเดตอีกครั้ง",
  failed: "ติดต่อ Google ไม่ได้ ลองอีกครั้ง",
  not_connected: "การเชื่อมต่อกับ Google หมดอายุแล้ว เชื่อมใหม่อีกครั้ง",
};

export function MentorCalendarSync({ state, result, onState }: { state: CalendarState | null; result: ConnectResult | null; onState: (s: CalendarState) => void }) {
  const [busy, setBusy] = useState<"sync" | "disconnect" | null>(null);
  const [message, setMessage] = useState<{ tone: "done" | "error"; text: string } | null>(result ? RESULT_TEXT[result] : null);

  if (!state || !state.configured) return null;

  const call = async (kind: "sync" | "disconnect") => {
    setBusy(kind);
    setMessage(null);
    try {
      const res = await fetch("/api/hackathon/mentor/google", { method: kind === "sync" ? "POST" : "DELETE" });
      const data = await res.json();
      if (data.state) onState(data.state);
      if (kind === "disconnect") setMessage({ tone: "done", text: "เลิกเชื่อมแล้ว นัดที่บันทึกไปแล้วยังอยู่ใน Google Calendar ของคุณ" });
      else if (data.status === "ok") setMessage({ tone: "done", text: "Google Calendar ตรงกับตารางนี้แล้ว" });
      else setMessage({ tone: "error", text: SYNC_ERROR[data.status] ?? SYNC_ERROR.failed });
    } catch {
      setMessage({ tone: "error", text: SYNC_ERROR.failed });
    }
    setBusy(null);
  };

  const pending = state.connected ? pendingLine(state) : null;
  const slab = { background: EL.cream, color: EL.ink, fontWeight: 400 } as const;
  const outline = { border: `1px solid ${EL.cream}`, color: EL.cream, fontWeight: 400 } as const;

  return (
    <div className="mt-6 px-4 py-4 sm:px-5" style={{ border: RULE, background: "rgba(30,28,26,0.6)" }}>
      <h3 className="text-[20px] leading-[1.35]" style={{ fontWeight: 400 }}>
        Google Calendar
      </h3>

      {!state.connected ? (
        <>
          <p className="mt-1 max-w-[620px] text-[16px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            เชื่อมครั้งเดียว นัดที่คุณตอบรับจะเข้า Google Calendar และนัดที่ถูกยกเลิกจะถูกลบออกให้ เราสร้างปฏิทินใหม่ชื่อ PassionSeed Mentor และแก้ได้เฉพาะปฏิทินนั้น ไม่เห็นนัดอื่นของคุณ
          </p>
          {/* A plain link: this address redirects to Google, so it must not be prefetched. */}
          <a href="/api/hackathon/mentor/google/connect" className="mt-4 inline-flex min-h-[48px] items-center px-5 text-[17px]" style={slab}>
            เชื่อม Google Calendar
          </a>
        </>
      ) : (
        <>
          <p className="mt-1 text-[16px] leading-[1.6]" style={{ fontWeight: pending ? 400 : 300, color: pending ? EL.cream : EL.toxicCyan }} role="status">
            {pending ?? "ตรงกับตารางนี้แล้ว"}
          </p>
          <button type="button" onClick={() => call("sync")} disabled={busy !== null} className={`mt-4 min-h-[48px] px-5 text-[17px] ${busy !== null ? "opacity-40" : ""}`} style={pending ? slab : outline}>
            {busy === "sync" ? "กำลังอัปเดต" : "อัปเดต Google Calendar"}
          </button>
          <button
            type="button"
            onClick={() => call("disconnect")}
            disabled={busy !== null}
            className="mt-2 block min-h-[44px] text-[16px] underline underline-offset-4"
            style={{ fontWeight: 300, color: EL.creamSoft }}
          >
            {busy === "disconnect" ? "กำลังเลิกเชื่อม" : "เลิกเชื่อม Google Calendar"}
          </button>
        </>
      )}

      {message && (
        <div className="mt-4">
          <Notice tone={message.tone}>{message.text}</Notice>
        </div>
      )}
    </div>
  );
}
