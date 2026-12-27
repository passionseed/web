"use client";

import { useState } from "react";

import s from "./me.module.css";

/** True for a moment after `run` succeeds, so a button can say it worked. */
function useDone(): [boolean, () => void] {
  const [done, setDone] = useState(false);
  return [
    done,
    () => {
      setDone(true);
      window.setTimeout(() => setDone(false), 2000);
    },
  ];
}

/** The AI prompt for the team's stop: one tap copies it, and it can be read in full first. */
export function AskAi({ prompt }: { prompt: string }) {
  const [copied, markCopied] = useDone();
  const [open, setOpen] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      markCopied();
    } catch {
      // Clipboard blocked: show the text, so it can be copied by hand.
      setOpen(true);
    }
  };
  return (
    <div>
      <p className={s.text}>ก๊อปไปวางใน ChatGPT, Gemini หรือ Claude ได้เลย ให้ AI ช่วยสอนและถามกลับ ไม่ใช่ทำงานแทนทีม</p>
      <div className={s.pair}>
        <button type="button" className={s.quietButton} onClick={() => void copy()} aria-live="polite">
          {copied ? "ก๊อปแล้ว" : "ก๊อปคำถามให้ AI"}
        </button>
        <button type="button" className={s.link} onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? "ซ่อน" : "อ่านก่อน"}
        </button>
      </div>
      {open && <textarea className={s.prompt} readOnly rows={9} value={prompt} aria-label="คำถามที่จะส่งให้ AI" onFocus={(e) => e.currentTarget.select()} />}
    </div>
  );
}

/** The team's invite link, copied in one tap: the main action while someone is alone in a team. */
export function InviteLink({ path }: { path: string }) {
  const [copied, markCopied] = useDone();
  const [blocked, setBlocked] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
      markCopied();
    } catch {
      // Clipboard blocked: show the link, so it can be copied by hand.
      setBlocked(true);
    }
  };
  return (
    <>
      <button type="button" className={s.button} onClick={() => void copy()} aria-live="polite">
        {copied ? "ก๊อปแล้ว" : "ก๊อปลิงก์ชวนเพื่อนเข้าทีม"}
      </button>
      {blocked && <p className={s.text}>{path}</p>}
    </>
  );
}

/** Shares a public page of ours: the phone's share sheet, or a copied link on a computer. */
export function Share({ path, title }: { path: string; title: string }) {
  const [copied, markCopied] = useDone();
  const share = async () => {
    const url = new URL(path, window.location.origin).href;
    try {
      if (window.matchMedia("(pointer: coarse)").matches && typeof navigator.share === "function") {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      markCopied();
    } catch {
      // The person closed the share sheet, or the clipboard is blocked: nothing to undo.
    }
  };
  return (
    <button type="button" className={s.link} onClick={() => void share()} aria-live="polite">
      {copied ? "ก๊อปลิงก์แล้ว" : "แชร์"}
    </button>
  );
}
