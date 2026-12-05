"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";

import { EL, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { PixelIcon } from "@/components/hackathon/poster/elemental/pixel-art";
import type { HomeNameStyle } from "@/lib/hackathon/elemental/home-facts";
import { placeholderName } from "@/lib/hackathon/elemental/lobby";
import { STORY_PROOF_MIN_VIEWS, STORY_SECTION_ID } from "@/lib/hackathon/elemental/story-proof";
import { nameStyleCss, type TeamNameStyle } from "@/lib/hackathon/elemental/team-style";
import { presetOf, presetOpen, STYLE_PRESETS } from "@/lib/hackathon/elemental/team-style-presets";

import { LobbyTile } from "../lobby/LobbyTile";
import { surfaceVars } from "../share/ui";

/**
 * The home's waiting-room preview (Big, 2026-12-01): the team's name drawn
 * by the lobby's own tile (LobbyTile, on the lobby's dark ground), so it is
 * exactly what every team in the room sees. Under it, a few ready-made styles
 * (STYLE_PRESETS). The plain one is free; the others start locked and open
 * when a member's Instagram Story proof is approved by staff (or by the
 * team's share-link devices). A locked style can be tried in the preview but
 * not saved. "ใช้แบบนี้" saves through the same route as the full editor,
 * which checks every unlock again. Needs teamStyleFonts on a wrapper.
 * No pressure copy: no streaks, countdowns or "you missed". When sharing has
 * closed and nothing is waiting, locked styles are simply not shown.
 */

// copy: reviewed by Gemini (Antigravity) and Codex, 2026-12-01; lines both flagged were changed
export const PREVIEW_COPY = {
  title: "ชื่อทีมในห้องรอ",
  lead: "ทุกทีมในห้องรอเห็นชื่อทีมเราแบบนี้",
  room: "ตัวอย่างในห้องรอ",
  unsaved: "ตัวอย่าง ยังไม่บันทึก",
  unnamed: (placeholder: string) => `ยังไม่ได้ตั้งชื่อ ห้องรอเลยขึ้นเป็น ${placeholder} ตั้งชื่อแล้วจะขึ้นในแบบที่บันทึกไว้`,
  setName: "ตั้งชื่อทีม",
  styles: "แบบชื่อทีม",
  sample: "ชื่อทีม",
  current: "ที่ปรับเอง",
  locked: "ล็อกอยู่",
  tryLocked: "แบบนี้ยังล็อกอยู่ ดูตัวอย่างได้ แต่ยังบันทึกไม่ได้",
  use: "ใช้แบบนี้",
  saving: "กำลังบันทึก…",
  saved: "บันทึกแล้ว",
  seeLobby: "ดูในห้องรอ",
  failed: "บันทึกไม่สำเร็จ ลองอีกครั้ง",
  lockedError: "แบบนี้ยังล็อกอยู่ รีเฟรชหน้านี้แล้วลองใหม่",
  closed: "ตอนนี้เปลี่ยนชื่อและแบบชื่อทีมไม่ได้แล้ว",
  unlockHow: `แบบที่มีกุญแจ: ลงโปสเตอร์ในสตอรี่ IG ให้ครบ ${STORY_PROOF_MIN_VIEWS} วิว แล้วส่งภาพหน้าจอ ทีมงานตรวจผ่านแล้วจะปลดล็อกให้ทั้งทีม`,
  unlockLink: "ปลดล็อกด้วยสตอรี่ IG",
  pending: "ส่งภาพหน้าจอแล้ว รอทีมงานตรวจ ถ้าผ่าน จะปลดล็อกทุกแบบให้ทั้งทีม",
  revoked: "ทีมงานตรวจภาพหน้าจอแล้วยังไม่ผ่าน ส่งภาพใหม่ได้",
  resend: "ส่งภาพใหม่",
  unlocked: "ทีมงานตรวจผ่านแล้ว ทั้งทีมใช้ได้ทุกแบบ",
  editor: "ปรับสี ฟอนต์ และเอฟเฟกต์เอง",
};

type Option = { id: string; th: string; style: TeamNameStyle; open: boolean };

const textLink = "underline underline-offset-4";
const ground: CSSProperties = { ...surfaceVars("ground"), backgroundColor: EL_GROUND.bg, color: EL_GROUND.text };

/** The style options to show: the team's own hand-made style first (if it isn't a preset), then the presets, minus locked ones nobody can unlock now. */
export function previewOptions(data: Pick<HomeNameStyle, "style" | "devices" | "storyUnlocked" | "storyProof">, canUnlock: boolean): Option[] {
  const presets = STYLE_PRESETS.map((p) => ({ id: p.id as string, th: p.th as string, style: p.style as TeamNameStyle, open: presetOpen(p, data.devices, data.storyUnlocked) }));
  const own = presetOf(data.style) ? [] : [{ id: "current", th: PREVIEW_COPY.current, style: data.style, open: true }];
  return [...own, ...presets.filter((p) => p.open || canUnlock || data.storyProof === "pending")];
}

/** One style button: the team's name in that style on a dark mini tile, its label, a lock when it isn't open yet. */
function StyleButton({ option, name, on, onPick }: { option: Option; name: string; on: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onPick}
      className="flex min-h-11 min-w-0 flex-col gap-1.5 text-left"
    >
      <span
        className="flex h-14 w-full items-center justify-center overflow-hidden rounded-[2px] px-2"
        style={{ ...ground, boxShadow: on ? `inset 0 0 0 2px ${EL.flame}` : `inset 0 0 0 1px ${EL_GROUND.rule}` }}
      >
        <span
          className="block max-w-full truncate"
          style={{ fontSize: 18, lineHeight: 1.4, paddingBlock: "0.1em", opacity: option.open ? 1 : 0.55 }}
          aria-hidden="true"
        >
          <span style={nameStyleCss(option.style, "ground")}>{name}</span>
        </span>
      </span>
      <span className="flex items-center gap-1.5 text-sm" style={{ color: on ? EL.ink : EL.inkSoft, fontWeight: on ? 600 : 400 }}>
        {!option.open && <PixelIcon name="lock" size={9} />}
        <span className="truncate">{option.th}</span>
        {!option.open && <span className="sr-only"> {PREVIEW_COPY.locked}</span>}
      </span>
    </button>
  );
}

/** How the locked styles open, by this person's own proof and the team's. */
function UnlockNote({ data, shareHref }: { data: HomeNameStyle; shareHref: string | null }) {
  const story = shareHref ? `${shareHref.split("#")[0]}#${STORY_SECTION_ID}` : null;
  if (data.storyUnlocked) {
    return (
      <p className="flex items-center gap-2 text-sm" style={{ color: EL.inkSoft }}>
        <PixelIcon name="check" size={9} color={EL.flame} />
        {PREVIEW_COPY.unlocked}
      </p>
    );
  }
  if (data.storyProof === "pending") {
    return (
      <p role="status" className="text-sm" style={{ color: EL.inkSoft }}>
        {PREVIEW_COPY.pending}
      </p>
    );
  }
  if (!story) return null;
  return (
    <div className="space-y-1 text-sm" style={{ color: EL.inkSoft }}>
      <p>{data.storyProof === "revoked" ? PREVIEW_COPY.revoked : PREVIEW_COPY.unlockHow}</p>
      <Link href={story} className={`inline-block min-h-11 py-2 font-semibold ${textLink}`} style={{ color: EL.ink }}>
        {data.storyProof === "revoked" ? PREVIEW_COPY.resend : PREVIEW_COPY.unlockLink}
      </Link>
    </div>
  );
}

export function TeamNamePreview({
  token,
  data,
  shareHref,
  editHref,
  lobbyHref = "/hackathon/elemental/lobby",
  demo = false,
}: {
  token: string;
  data: HomeNameStyle;
  /** The share page while sharing is open: where the Story screenshot is sent. */
  shareHref: string | null;
  /** The full editor (board name, colour, font, effect). */
  editHref: string;
  lobbyHref?: string;
  /** The demo: nothing saves. */
  demo?: boolean;
}) {
  const [saved, setSaved] = useState<TeamNameStyle>(data.style);
  const options = previewOptions({ ...data, style: saved }, Boolean(shareHref));
  const [pickedId, setPickedId] = useState<string | null>(() => presetOf(data.style) ?? (options[0]?.id === "current" ? "current" : null));
  const picked = options.find((o) => o.id === pickedId) ?? null;
  const draft = picked?.style ?? saved;
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  const named = Boolean(data.boardName);
  const placeholder = placeholderName(data.key);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const locked = picked ? !picked.open : false;

  const save = async () => {
    if (!picked || locked || !dirty || state === "saving") return;
    setState("saving");
    setError(null);
    let result = "ok";
    if (demo) {
      await new Promise((r) => setTimeout(r, 800));
    } else {
      result = await fetch(`/api/hackathon/elemental/${token}/team-style`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ style: picked.style }),
      })
        .then(async (r) => (r.ok ? "ok" : (((await r.json().catch(() => ({}))) as { error?: string }).error ?? "failed")))
        .catch(() => "failed");
    }
    if (result !== "ok") {
      setState("error");
      setError(result === "locked" ? PREVIEW_COPY.lockedError : result === "closed" ? PREVIEW_COPY.closed : PREVIEW_COPY.failed);
      return;
    }
    setSaved(picked.style);
    setState("saved");
  };

  const pick = (id: string) => {
    setPickedId(id);
    setState("idle");
    setError(null);
  };

  return (
    <section id="name" aria-labelledby="name-title" className="scroll-mt-6 space-y-4 border-t pt-8" style={{ borderColor: "rgba(29,33,31,0.12)" }}>
      <div className="space-y-1">
        <h2 id="name-title" className="text-lg font-semibold">
          {PREVIEW_COPY.title}
        </h2>
        <p className="text-sm" style={{ color: EL.inkSoft }}>
          {PREVIEW_COPY.lead}
        </p>
      </div>

      {/* The lobby's own tile on the lobby's ground: what the room shows. */}
      <div className="rounded-2xl p-4" style={ground} aria-live="polite">
        <ul aria-label={PREVIEW_COPY.room} className="flex">
          <LobbyTile team={named ? { name: data.boardName!, style: draft, placeholder: false } : { name: placeholder, style: draft, placeholder: true }} />
        </ul>
        {named && dirty && (
          <p className="mt-2 text-xs" style={{ color: EL_GROUND.fine }}>
            {PREVIEW_COPY.unsaved}
          </p>
        )}
      </div>

      {!named && (
        <p className="text-sm" style={{ color: EL.inkSoft }}>
          {PREVIEW_COPY.unnamed(placeholder)}{" "}
          <Link href={editHref} className={`font-semibold ${textLink}`} style={{ color: EL.ink }}>
            {PREVIEW_COPY.setName}
          </Link>
        </p>
      )}

      {data.editable ? (
        <>
          <div role="radiogroup" aria-label={PREVIEW_COPY.styles} className="grid grid-cols-3 gap-x-2 gap-y-3">
            {options.map((o) => (
              <StyleButton key={o.id} option={o} name={data.boardName ?? PREVIEW_COPY.sample} on={o.id === pickedId} onPick={() => pick(o.id)} />
            ))}
          </div>

          <div className="space-y-2">
            {locked ? (
              <p role="status" className="text-sm" style={{ color: EL.inkSoft }}>
                {PREVIEW_COPY.tryLocked}
              </p>
            ) : state === "saved" && !dirty ? (
              <p role="status" className="flex flex-wrap items-baseline gap-x-4 text-sm">
                <span>{PREVIEW_COPY.saved}</span>
                <Link href={lobbyHref} className={`inline-block min-h-11 py-2 font-semibold ${textLink}`}>
                  {PREVIEW_COPY.seeLobby}
                </Link>
              </p>
            ) : (
              dirty && (
                <button
                  type="button"
                  onClick={save}
                  disabled={state === "saving"}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-full px-6 py-3 text-base font-semibold disabled:opacity-60"
                  style={{ boxShadow: `inset 0 0 0 2px ${EL.ink}`, color: EL.ink }}
                >
                  {state === "saving" ? PREVIEW_COPY.saving : PREVIEW_COPY.use}
                </button>
              )
            )}
            {error && (
              <p role="alert" className="text-sm" style={{ color: EL.ember }}>
                {error}
              </p>
            )}
          </div>

          <UnlockNote data={data} shareHref={shareHref} />

          <Link href={editHref} className={`inline-block min-h-11 py-2 text-sm ${textLink}`}>
            {PREVIEW_COPY.editor}
          </Link>
        </>
      ) : (
        <p className="text-sm" style={{ color: EL.inkSoft }}>
          {PREVIEW_COPY.closed}
        </p>
      )}
    </section>
  );
}
