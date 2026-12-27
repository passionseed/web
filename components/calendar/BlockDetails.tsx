"use client";

import { Check, ClipboardList, ExternalLink, MapPin, Pencil, StickyNote, Trash2, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";

import { KIND_STYLE, bangkokParts, shortThaiDay, timeRange, type CalendarBlock } from "@/lib/calendar/core";
import type { Attendance } from "@/lib/calendar/attendance";
import type { ShareSettings } from "@/lib/calendar/notify";

import type { CalendarTone } from "./AgendaList";
import { ShareButton } from "./ShareButton";

/** Everything about one block, with join / edit / delete and optional extra actions. */
export function BlockDetails({
  block,
  share,
  fresh,
  onJoin,
  onEdit,
  onDelete,
  onPlace,
  tone = "default",
}: {
  block: CalendarBlock;
  share: ShareSettings;
  /** Just added: nudge the creator to tell the group. */
  fresh?: boolean;
  onJoin: (joined: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
  /** Whiteboard only: drop the block onto the canvas as a sticky. */
  onPlace?: () => void;
  /** "grain" on a whiteboard: see CalendarTone. */
  tone?: CalendarTone;
}) {
  const style = KIND_STYLE[block.kind];
  const editable = block.source === "block";
  const grain = tone === "grain";
  const soft = grain ? "wb-soft" : "opacity-60";
  const mid = grain ? "" : "opacity-80";
  const outline = grain ? "wb-btn wb-btn--quiet inline-flex min-h-8 items-center gap-1 px-2.5 text-xs" : "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/30 px-4 text-sm font-medium transition-transform active:scale-95";
  const iconButton = grain ? "wb-window__btn" : "grid h-11 w-11 place-items-center rounded-full opacity-70 hover:opacity-100";
  const small = grain ? "text-xs" : "text-sm";
  return (
    <div className={grain ? "space-y-2 text-sm" : "space-y-3 text-base"}>
      <div className="flex items-start gap-2">
        {!grain && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: style.color }} />}
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">{block.title}</p>
          <p className={`${small} ${grain ? "wb-soft" : "opacity-70"}`}>
            {shortThaiDay(bangkokParts(block.startsAt).date)} · {timeRange(block)} · {style.label}
          </p>
        </div>
      </div>
      {fresh && (
        <div className={grain ? "wb-box wb-box--dashed p-2.5 text-xs" : "cal-line border-t pt-3 text-sm"}>
          <p className="mb-1.5 font-medium">เพิ่มแล้ว! บอกเพื่อนในกลุ่มเลยไหม</p>
          <ShareButton block={block} share={share} prominent tone={tone} />
        </div>
      )}
      {(block.room || (block.boardUrl && block.source === "block")) && <RoomLinks block={block} tone={tone} />}
      {block.place && (
        <p className={`flex items-center gap-1.5 ${small} ${mid}`}>
          <MapPin className="h-3.5 w-3.5" /> {block.place}
        </p>
      )}
      {block.note && <p className={`whitespace-pre-wrap ${small} ${mid}`}>{block.note}</p>}
      {block.createdBy && <p className={`${small} ${soft}`}>สร้างโดย {block.createdBy.name}</p>}
      {editable && (
        <p className={small}>
          <span className={soft}>มา {block.people.length} คน</span>
          {block.people.length > 0 && <span className={mid}>: {block.people.map((p) => p.name).join(", ")}</span>}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        {editable && (
          <button
            type="button"
            onClick={() => onJoin(!block.joined)}
            aria-pressed={block.joined}
            className={
              grain
                ? `wb-btn inline-flex min-h-8 items-center gap-1 px-3 text-xs font-medium ${block.joined ? "wb-btn--quiet" : ""}`
                : `inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold transition-transform active:scale-95 ${block.joined ? "border border-white/30" : "bg-white text-[#10111a]"}`
            }
          >
            {grain && block.joined && <Check className="wb-accent h-3.5 w-3.5" strokeWidth={2} aria-hidden />}
            {block.joined ? (grain ? "ไปด้วย (กดเพื่อยกเลิก)" : "✓ ไปด้วย (กดเพื่อยกเลิก)") : "ไปด้วย"}
          </button>
        )}
        {block.boardUrl && block.source === "team" && (
          <a href={block.boardUrl} target="_blank" rel="noreferrer" className={outline}>
            <ExternalLink className="h-3.5 w-3.5" /> บอร์ดทีม
          </a>
        )}
        {block.source !== "team" && !fresh && <ShareButton block={block} share={share} tone={tone} />}
        {onPlace && (
          <button type="button" onClick={onPlace} className={outline}>
            <StickyNote className="h-3.5 w-3.5" /> วางบนบอร์ด
          </button>
        )}
        {block.canEdit && (
          <>
            <button type="button" title="แก้ไข · Edit" aria-label="แก้ไข · Edit" onClick={onEdit} className={`ml-auto ${iconButton}`}>
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="ลบ · Delete"
              aria-label="ลบ · Delete"
              onClick={() => window.confirm("ลบนัดนี้? ทุกคนจะไม่เห็นอีก") && onDelete()}
              className={grain ? `${iconButton} wb-danger` : `${iconButton} hover:text-[#ff9d9d]`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** Opens 15 minutes before the start, until the end. */
const ROOM_OPENS_MS = 15 * 60_000;

/**
 * The room: the Discord voice channel and the room board, side by side, and
 * once it has started, how many who booked have arrived (counts only).
 */
function RoomLinks({ block, tone }: { block: CalendarBlock; tone: CalendarTone }) {
  const grain = tone === "grain";
  const now = Date.now();
  const live = now >= Date.parse(block.startsAt) - ROOM_OPENS_MS && now <= Date.parse(block.endsAt);
  const started = now >= Date.parse(block.startsAt);
  const [attendance, setAttendance] = useState<Attendance | null>(null);

  useEffect(() => {
    if (!started || !block.boardUrl || block.source !== "block") return;
    let cancelled = false;
    fetch(`/api/calendar/${block.id}/attendance`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { attendance: Attendance | null } | null) => !cancelled && setAttendance(data?.attendance ?? null))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [block.id, block.boardUrl, block.source, started]);

  const link = (live: boolean) =>
    grain
      ? `wb-btn inline-flex min-h-8 items-center gap-1.5 px-3 text-xs font-medium ${live ? "wb-btn--solid" : "wb-btn--quiet"}`
      : `inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-transform active:scale-95 ${live ? "bg-[var(--site-accent)] text-[#10111a]" : "border border-white/30"}`;

  return (
    <div className={grain ? "wb-box space-y-1.5 p-2" : "cal-line space-y-2 border-t pt-3"}>
      <p className={`${grain ? "text-xs" : "text-sm"} font-medium`}>{live ? "ห้องเปิดแล้ว เข้ามาเลย" : "ห้องของนัดนี้"}</p>
      <div className="flex flex-wrap gap-1.5">
        {block.room && (
          <a href={block.room.url} target="_blank" rel="noreferrer" className={link(live)}>
            <Volume2 className="h-3.5 w-3.5" /> เข้าห้อง {block.room.name}
          </a>
        )}
        {block.boardUrl && (
          <a href={block.boardUrl} target="_blank" rel="noreferrer" className={link(live && !block.room)}>
            <ClipboardList className="h-3.5 w-3.5" /> บอร์ดห้อง
          </a>
        )}
      </div>
      <p className={grain ? "wb-soft text-[11px]" : "text-sm opacity-70"}>มาถึงแปะการ์ด 👋 · ติดตรงไหนแปะ 🙏 · ช่วยได้แปะ 🙋 · ก่อนออกแปะ ✅ สิ่งที่จะทำต่อ</p>
      {attendance && (
        <p className={grain ? "text-xs" : "text-sm"}>
          มาแล้ว {attendance.bookedArrived}/{attendance.booked} คนที่จอง
          {attendance.walkIns > 0 ? ` · มาเพิ่ม ${attendance.walkIns}` : ""} · ขอความเห็น {attendance.askedHelp} · ช่วยเพื่อน{" "}
          {attendance.gaveHelp} · ปิดท้าย {attendance.closed}
        </p>
      )}
    </div>
  );
}
