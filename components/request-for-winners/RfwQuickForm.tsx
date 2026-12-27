"use client";

import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";

import {
  shiftHighInterestSchema,
  toHighInterestErrors,
  type ShiftHighInterestErrors,
} from "@/lib/shift/highInterest";
import { trackMetaEvent } from "@/components/shift/MetaPixel";

import { useApplyClock } from "./applyClock";
import { submissionId, useApplyDraft, type ApplyWay } from "./applyDraft";
import { RFW, maybeThaiDate } from "./facts";
import { ButtonFace } from "./parts";
import { savedPayUrl, savePayUrl } from "./payLink";
import { RfwDiscordJoin } from "./RfwDiscordJoin";
import { RfwNextSteps } from "./RfwNextSteps";
import { getRfwAttribution, trackRfw } from "./rfwTrack";
import { SLOTS } from "./theme-test/slots";
import s from "./sheet.module.css";

/**
 * The short form, for both ways in:
 * - pay: name, phone and LINE ID (needed to send the Discord link; Angpao, 2026-12-16), then
 *   straight to the PromptPay QR.
 * - talk: name and phone only; staff call back, nothing to pay.
 * - winner: a contest winner's free place (Angpao, 2026-12-16): name, phone and LINE ID, nothing
 *   to pay, then the round's Discord invite (from the server's reply) and LINE for anything else.
 * It saves through the live SHIFT High form's API (Request for Winners is
 * SHIFT High, brain decisions/log.md 2026-12-07). That table needs a team,
 * a LINE ID and a reason, so this form fills the ones it doesn't ask for with
 * clear markers and staff can tell these rows came from here.
 */

const FROM_HERE: Record<ApplyWay, string> = {
  pay: "Request for Winners (สแกน QR)",
  talk: "Request for Winners (ขอคุยก่อน)",
  winner: "Request for Winners (ผู้ชนะ สมัครฟรี)",
};
const FORM_NAME = { pay: "quick", talk: "talk", winner: "winner" } as const;
const NOT_GIVEN = "-";

type Status = "idle" | "sending" | "leaving" | "done" | "failed";

/**
 * Winners and finalists of any contest join free (Big, 2026-12-21). On /shift-high the link goes to that
 * section of the page and closes the sheet; where the page has no such section, to LINE as before.
 */
function toWinners(event: MouseEvent<HTMLAnchorElement>) {
  const winners = document.getElementById("winners");
  if (!winners) return;
  event.preventDefault();
  event.currentTarget.closest("dialog")?.close();
  winners.scrollIntoView({ behavior: "smooth", block: "start" });
}

function submitLabel(status: Status, way: ApplyWay): string {
  if (status === "leaving") return "กำลังเปิด QR...";
  if (status === "sending") return "กำลังส่ง...";
  if (way === "talk") return "ฝากเบอร์ให้ทีมโทรกลับ";
  if (way === "winner") return "ส่งใบสมัคร";
  return RFW.priceBaht ? "ถัดไป: สแกน QR" : "ส่ง";
}

/** After leaving a number: what happens next, and no bill. */
function TalkThanks() {
  return (
    <div role="status">
      <p className={s.done}>ได้รับเบอร์แล้ว ขอบคุณนะ</p>
      <p className={`mt-3 ${s.body}`}>ทีม PassionSeed จะโทรกลับ ชวนผู้ปกครองมาคุยด้วยกันได้เลย</p>
      <a
        href={RFW.lineUrl}
        data-rfw-cta="talk_line"
        target="_blank"
        rel="noopener noreferrer"
        className={`mt-4 inline-block text-base ${s.link}`}
      >
        อยากถามเลย? ทัก LINE @passionseed
      </a>
    </div>
  );
}

/**
 * After a winner's free sign-up: nothing to pay. The Discord invite when the server sent one (Big,
 * 2026-12-18), with LINE under it; without one, LINE as before, and the team sends the link there.
 */
function WinnerThanks({ discordUrl }: { discordUrl: string | null }) {
  return (
    <div role="status">
      <p className={s.done}>ได้รับใบสมัครแล้ว ขอบคุณนะ</p>
      {discordUrl ? (
        <>
          <RfwDiscordJoin url={discordUrl} className="mt-5" buttonClassName={s.main} />
          <a
            href={RFW.lineUrl}
            data-rfw-cta="winner_done_line"
            target="_blank"
            rel="noopener noreferrer"
            className={`mt-5 inline-block text-base ${s.link}`}
          >
            มีคำถาม? ทัก LINE @passionseed
          </a>
        </>
      ) : (
        <>
          <p className={`mt-3 ${s.body}`}>
            ขั้นต่อไป ทัก LINE @passionseed บอกทีมว่าสมัคร {RFW.name} แล้ว ทีมจะส่งลิงก์เข้า Discord ให้ทาง LINE
          </p>
          <a
            href={RFW.lineUrl}
            data-rfw-cta="winner_done_line"
            target="_blank"
            rel="noopener noreferrer"
            className={`${s.main} mt-5 w-full`}
          >
            <ButtonFace>ทัก LINE @passionseed</ButtonFace>
          </a>
        </>
      )}
    </div>
  );
}

export function RfwQuickForm({ way }: { way: ApplyWay }) {
  const paying = way === "pay";
  const winner = way === "winner";
  // Both the paid place and the winner's free place need a LINE ID: the Discord link goes there.
  const asksLine = paying || winner;
  const formName = FORM_NAME[way];
  const sendingRef = useRef(false);
  const [draft, setDraft] = useApplyDraft();
  const { fullName, phone, lineId } = draft;
  // Until the page is interactive a tap can't reach submit(): hold the button rather than lose the answers.
  const [ready, setReady] = useState(false);
  const [errors, setErrors] = useState<ShiftHighInterestErrors>({});
  const [status, setStatus] = useState<Status>("idle");
  const [discordUrl, setDiscordUrl] = useState<string | null>(null);
  const { closed } = useApplyClock();
  // Applied on this phone before, and left to pay later: one tap back to the QR.
  const [resume, setResume] = useState<string | null>(null);
  useEffect(() => {
    setReady(true);
    setResume(savedPayUrl());
    // Back from the QR page: browsers restore this page as it was left, mid-"opening". Make it usable again.
    const onShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setStatus("idle");
      setResume(savedPayUrl());
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sendingRef.current) return;

    const payload = {
      id: submissionId(draft, way),
      fullName,
      phone,
      // These need a real LINE ID; the talk-first form doesn't ask for one.
      lineId: asksLine ? lineId.trim() : NOT_GIVEN,
      teamName: FROM_HERE[way],
      reason: FROM_HERE[way],
      form: formName,
      attribution: getRfwAttribution(),
    };
    const parsed = shiftHighInterestSchema.safeParse(payload);
    if (!parsed.success) {
      const found = toHighInterestErrors(parsed.error);
      setErrors(found);
      trackRfw("invalid", Object.keys(found).join(","), { once: false });
      return;
    }

    sendingRef.current = true;
    setStatus("sending");
    try {
      const res = await fetch("/api/shift/high-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 422 && body.fields) {
        setErrors(body.fields);
        setStatus("idle");
        trackRfw("invalid", Object.keys(body.fields).join(","), { once: false });
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      trackRfw("submitted", formName);
      trackMetaEvent(way === "talk" ? "Contact" : "Lead", { content_name: "request_for_winners" });
      // Straight to paying (Big, 2026-12-14). Without a pay link, the thank-you.
      if (paying && typeof body.payUrl === "string" && body.payUrl.startsWith("/request-for-winners/pay/")) {
        savePayUrl(body.payUrl);
        window.location.assign(body.payUrl);
        // Stay on "opening the QR" while the pay page loads.
        setStatus("leaving");
        return;
      }
      if (typeof body.discordUrl === "string" && body.discordUrl.startsWith("https://discord.gg/")) setDiscordUrl(body.discordUrl);
      setStatus("done");
    } catch {
      setStatus("failed");
      trackRfw("submit_failed", formName, { once: false });
    } finally {
      sendingRef.current = false;
    }
  }

  if (status === "done") {
    if (winner) return <WinnerThanks discordUrl={discordUrl} />;
    if (!paying) return <TalkThanks />;
    return (
      <div role="status">
        <p className={s.done}>ได้รับแล้ว ขอบคุณนะ</p>
        <RfwNextSteps className={`mt-6 ${s.body}`} />
      </div>
    );
  }

  const resumeLink = paying && resume && (
    <a
      href={resume}
      data-rfw-cta="resume_pay"
      className="block border-b border-white/10 pb-4 text-base text-white"
    >
      สมัครไว้แล้ว? <span className={s.link}>ดูสถานะหรือจ่ายต่อ</span>
    </a>
  );

  if (closed) {
    return (
      <div className="space-y-4">
        {resumeLink}
        <p className={s.done}>ปิดรับสมัครแล้ว {maybeThaiDate(RFW.closesOn)}</p>
        <a
          href={RFW.lineUrl}
          data-rfw-cta="closed_line"
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-block text-base ${s.link}`}
        >
          ทักทีมทาง LINE @passionseed
        </a>
      </div>
    );
  }

  const busy = status === "sending" || status === "leaving";
  return (
    <form
      // Without JavaScript a form defaults to GET, which would put a student's name and phone in the address.
      method="post"
      onSubmit={submit}
      onFocus={() => trackRfw("form_start", formName)}
      noValidate
      className="space-y-4"
    >
      {resumeLink}
      {way === "talk" && (
        <p className={s.body}>
          ไม่แน่ใจว่าเหมาะกับเราไหม? ฝากเบอร์ไว้ ทีมจะโทรกลับไปคุยก่อน ยังไม่ต้องจ่าย
        </p>
      )}
      <label className={s.label}>
        ชื่อ-นามสกุล
        <input
          name="fullName"
          autoComplete="name"
          value={fullName}
          onChange={(e) => setDraft({ fullName: e.target.value })}
          className={s.input}
          aria-invalid={Boolean(errors.fullName)}
        />
        {errors.fullName && <span role="alert" className={s.error}>{errors.fullName}</span>}
      </label>
      <label className={s.label}>
        {way === "talk" ? "เบอร์โทร (ของนักเรียนหรือผู้ปกครอง)" : "เบอร์โทร"}
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0812345678"
          value={phone}
          onChange={(e) => setDraft({ phone: e.target.value })}
          className={s.input}
          aria-invalid={Boolean(errors.phone)}
        />
        {errors.phone && <span role="alert" className={s.error}>{errors.phone}</span>}
      </label>
      {asksLine && (
        <label className={s.label}>
          LINE ID <small>(ไว้ส่งลิงก์ Discord)</small>
          <input
            name="lineId"
            autoComplete="off"
            autoCapitalize="none"
            required
            value={lineId}
            onChange={(e) => setDraft({ lineId: e.target.value })}
            className={s.input}
            aria-invalid={Boolean(errors.lineId)}
          />
          {errors.lineId && <span role="alert" className={s.error}>{errors.lineId}</span>}
        </label>
      )}
      {status === "failed" && (
        <p role="alert" className={s.error}>
          ส่งไม่สำเร็จ ลองกดอีกครั้งนะ
        </p>
      )}
      <button type="submit" disabled={busy || !ready} className={`${s.main} w-full ${busy ? "opacity-60" : ""}`}>
        <ButtonFace busy={busy}>{submitLabel(status, way)}</ButtonFace>
      </button>
      <noscript>
        <a href={RFW.lineUrl} className={`block text-base ${s.link}`}>
          ส่งฟอร์มไม่ได้? สมัครทาง LINE @passionseed
        </a>
      </noscript>
      {paying && (
        <p className={s.note}>
          <a
            href={RFW.lineUrl}
            data-rfw-cta="winner_line"
            target="_blank"
            rel="noopener noreferrer"
            onClick={toWinners}
            className={s.link}
          >
            {SLOTS.S1_B}
          </a>
        </p>
      )}
    </form>
  );
}
