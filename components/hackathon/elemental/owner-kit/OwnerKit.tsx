import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";
import type { OwnerConfirmRecord } from "@/lib/hackathon/elemental/owner-confirm";
import type { OwnerElement } from "@/lib/hackathon/elemental/owner-link";
import type { OwnerPrefill } from "@/lib/hackathon/elemental/owner-prefill";
import { UPLOADS_WAIT_FOR_APPROVAL } from "@/lib/hackathon/elemental/owner-register";
import type { OwnerUploadSlot } from "@/lib/hackathon/elemental/owner-upload";
import { OWNER_QA_ROLE_DETAIL, OWNER_QA_ROLE_LABEL } from "@/lib/hackathon/elemental/owner-qa";

import { Fold } from "./Fold";
import { FoldHashOpener } from "./FoldHashOpener";
import { OwnerFrame, RULE, Tag } from "./OwnerFrame";
import {
  ConfirmLead,
  ConfirmSummary,
  OwnerKitProgress,
  OwnerKitStatus,
  ProgressConfirm,
  ProgressUploader,
  UploadLead,
  UploadSummary,
} from "./OwnerKitProgress";
import { mentorStatusLine, ownerKitGuideOpen, ownerKitOpenFold } from "./owner-progress";
import { ElementMark, PixelScene, VideoOverlay } from "./PixelArt";
import { ALL_ELEMENTS, ELEMENT_MARKS, type SceneName } from "./scenes";

/**
 * The Elemental problem-owner kit: what we ask an organisation for (one short
 * problem clip, and if they have time, clips and photos of the place), how to
 * film it, and where to upload. Looks like the info poster
 * (poster/elemental/info): the key plate behind a dark veil, grain, cream
 * Trirong, Space Mono [tags].
 *
 * Not one long page (Big, 2026-12-01): every section opens and closes. A
 * signed link starts with what's left to do, then the confirm form and the
 * upload, then the reading (01 to 03), closed. Which one starts open depends
 * on what they've done (ownerKitOpenFold); the filming guide (02) also starts
 * open until their clip is in (ownerKitGuideOpen). The public guide and a
 * broken link keep the old order, 01 to 04.
 */

/**
 * The one deadline on the page: Thu 3 December. Moved from Wed 2 Dec by Big on
 * 2026-12-02 ("due 3"): the owners who joined on 1 Dec were asked for Thu 3 Dec.
 * Before that, Big moved it from Mon 30 Nov to Wed 2 Dec on 2026-11-29.
 */
export const DUE = "2026-12-03";
/** Q&A days: each owner picks one 30 to 60 minute group session on these days (Big, 2026-12-01; replaces bookable mentor hours of 2026-11-29). */
export const MENTOR_DAYS = "6 ถึง 9 ธ.ค.";

/** PassionSeed's public help channels, the same ones the SHIFT pages and emails use. */
const HELP = {
  lineId: "@passionseed",
  lineUrl: "https://line.me/R/ti/p/@passionseed",
  email: "hi@passionseed.org",
};


/** A short list of how-to lines under a [tag]. */
function TipBlock({ tag, lead, tips, accent }: { tag: string; lead?: string; tips: string[]; accent: string }) {
  return (
    <div className="mt-10 flex flex-col gap-2 pt-4 sm:flex-row sm:gap-6" style={{ borderTop: RULE }}>
      <span className="flex-none sm:w-[88px]"><Tag color={accent}>{tag}</Tag></span>
      <div>
        {lead && <p className="text-[19px] leading-[1.55]" style={{ fontWeight: 400 }}>{lead}</p>}
        <ul className="mt-1 space-y-1.5">
          {tips.map((t) => (
            <li key={t} className="flex gap-3 text-[17px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft }}>
              <span className="mt-[0.6em] h-1.5 w-1.5 flex-none" style={{ background: accent }} aria-hidden="true" />
              <span>{t}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function Help() {
  const link = { color: EL.cream, textDecoration: "underline", textUnderlineOffset: 4 } as const;
  return (
    <p className="mt-8 pt-4 text-[17px] leading-[1.6]" style={{ borderTop: RULE, fontWeight: 300, color: EL.creamSoft }}>
      <span style={{ color: EL.cream, fontWeight: 400 }}>ติดขัดตรงไหน</span> ทัก LINE{" "}
      <a href={HELP.lineUrl} target="_blank" rel="noopener noreferrer" style={link}>{HELP.lineId}</a> หรืออีเมล{" "}
      <a href={`mailto:${HELP.email}`} style={link}>{HELP.email}</a> หรือตอบกลับข้อความที่ส่งลิงก์นี้มาได้เลย
    </p>
  );
}

/**
 * What the owner talks through; someone off camera can ask them one by one.
 * Open on purpose (Big, 2026-11-29): no wrong answers, owners tell what they
 * really see, students pick their own angle. 3 and 4 follow how owners on the
 * 2026-11-29 Breathe Bangkok call framed problems: people's constraints, and
 * looking for the root cause instead of the symptom.
 */
const QUESTIONS = [
  { h: "คุณคือใคร", p: "ชื่อ องค์กร ทำงานอะไร อยู่ที่ไหน" },
  { h: "ใครเจอปัญหานี้", p: "คนกลุ่มไหนที่อยู่กับปัญหานี้ทุกวัน" },
  { h: "ทำไมเขายังต้องทำแบบเดิม", p: "ข้อจำกัดของเขาคืออะไร เช่น ต้นทุน แรงงาน เครื่องมือ" },
  { h: "มองลึกไปถึงต้นเหตุ", p: "อะไรในระบบทำให้ปัญหากลับมาซ้ำ ลองแก้อะไรไปแล้วบ้าง" },
  { h: "อยากชวนน้อง ๆ คิดเรื่องอะไร", p: "เปิดกว้างได้เลย น้อง ๆ จะเลือกมุมที่สนใจเอง" },
];

const TALK_TIPS = [
  "ให้เพื่อนร่วมงานถือมือถือแล้วถามทีละข้อ มองที่คนถาม ไม่ต้องมองจอ",
  "พูดผิดก็พูดประโยคนั้นใหม่ได้เลย ไม่ต้องหยุดอัด เราตัดให้",
  "รอ 2 วินาทีก่อนเริ่มพูด และหลังพูดจบ",
  "ถ่ายคนเดียวก็ได้ วางมือถือไว้ระดับสายตา เช่น พิงกองหนังสือหรือแก้ว ใช้กล้องหน้าได้",
];

const SOUND_TIPS = [
  "อยู่ห่างมือถือไม่เกิน 1 ช่วงแขน",
  "หลบลมหลังกำแพงหรืออาคาร หรือถ่ายในห้องข้างหน้าต่าง",
  "ปิดพัดลมและแอร์ อยู่ห่างจากถนน",
  "อัดลอง 5 วินาที แล้วเปิดฟังก่อนถ่ายจริง",
];

type Pair = { ok: SceneName; no: SceneName; noWide?: boolean; yes: string; nope: string };

const PAIRS: Pair[] = [
  { ok: "tall", no: "wide", noWide: true, yes: "แนวตั้ง", nope: "แนวนอน" },
  { ok: "eye", no: "below", yes: "กล้องระดับสายตา", nope: "ถ่ายจากข้างล่าง" },
  { ok: "lit", no: "backlit", yes: "หันหน้ารับแสง", nope: "ย้อนแสง หน้ามืด" },
  { ok: "close", no: "far", yes: "ใกล้มือถือ เสียงชัด", nope: "ไกลมือถือ เสียงลมกลบ" },
  { ok: "place", no: "wall", yes: "เห็นพื้นที่จริงข้างหลัง", nope: "กำแพงเปล่า" },
];

/** Frame sizes for the pairs: 9:16 and 16:9 at the same height and pixel size. */
const TALL = { w: 120, h: 213 };
const WIDE = { w: 378, h: 213 };

const SHOTS: { scene: SceneName; video?: string; title: string; kind: string; body: string }[] = [
  { scene: "land", video: "00:12", title: "ภาพกว้างของพื้นที่", kind: "คลิป + รูป", body: "ให้คนที่ไม่เคยไปเห็นว่าที่นั่นเป็นยังไง เช่น แม่น้ำ ทุ่ง ป่า ชุมชน" },
  { scene: "evidence", video: "00:08", title: "ภาพใกล้ของหลักฐาน", kind: "คลิป + รูป", body: "สิ่งที่บอกว่ามีปัญหา เช่น ขยะ ควัน น้ำเสีย ผลตรวจ หรือภาพหน้าจอโพสต์ปลอม" },
  { scene: "work", video: "00:15", title: "ภาพตอนลงพื้นที่", kind: "คลิป + รูป", body: "ผู้ใหญ่กำลังทำงานจริง เช่น เก็บตัวอย่าง คุยกับชาวบ้าน" },
  { scene: "portrait", title: "รูปคนเล่า", kind: "รูป", body: "1 รูป หน้าตรง ครึ่งตัว พื้นหลังเรียบ แสงธรรมชาติ" },
];

/** One example frame with a ✓ or ✗ in its corner. */
function Frame({ scene, size, good, elements, accent }: { scene: SceneName; size: { w: number; h: number }; good: boolean; elements: readonly OwnerElement[]; accent: string }) {
  return (
    <div
      className="relative min-w-0"
      style={{ flex: `${size.w / size.h} 1 0`, outline: good ? `2px solid ${EL.cream}` : `2px dashed ${EL.flame}`, outlineOffset: 3 }}
    >
      <PixelScene scene={scene} width={size.w} height={size.h} cell={4} elements={elements} accent={accent} />
      <span
        className="absolute left-1 top-1 flex h-6 w-6 items-center justify-center text-[15px] leading-none"
        style={{ background: good ? EL.toxicCyan : EL.flame, color: EL.char, fontWeight: 700 }}
        aria-hidden="true"
      >
        {good ? "✓" : "✗"}
      </span>
    </div>
  );
}

/** 01: what we ask for, what's optional, and what the owner gets. */
function AsksBody({ accent, upload }: { accent: string; upload: boolean }) {
  const optional = [
    { k: "คลิปสั้นและรูปของพื้นที่", v: "2 ถึง 3 คลิป คลิปละ 5 ถึง 15 วินาที ตามข้อ 03" },
    { k: "ชื่อ ตำแหน่ง และรูปคนเล่า", v: upload ? "ไว้ใส่ใต้คลิปให้ถูก รูปส่งในช่อง รูปคนเล่า ชื่อพิมพ์ในช่องข้อความตอนอัปโหลด" : "ไว้ใส่ใต้คลิปให้ถูก" },
    { k: "โลโก้และลิงก์เพจ", v: upload ? "ให้เราแท็กในโพสต์ โลโก้ส่งในช่อง โลโก้องค์กร" : "ให้เราแท็กในโพสต์" },
    {
      k: OWNER_QA_ROLE_LABEL,
      v: OWNER_QA_ROLE_DETAIL,
    },
    {
      k: "ร่วมตัดสินโจทย์ของคุณ",
      v: "ดูคลิปผลงานที่คัดมาเฉพาะโจทย์ของคุณ และมาดูผลงานจริงที่ Demo Day ส. 12 ธ.ค. ตึก CSII จุฬาฯ ได้",
    },
  ];
  return (
    <>
      <div className="flex flex-col gap-2 pb-4 sm:flex-row sm:gap-6">
        <span className="flex-none sm:w-[110px]"><Tag color={accent}>ต้องมี</Tag></span>
        <div>
          <p className="text-[23px] leading-[1.4]" style={{ fontWeight: 400 }}>คลิปเล่าโจทย์ 1 คลิป</p>
          <p className="mt-0.5 text-[17px] leading-[1.5]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            ราว 1 นาที ถ่ายตามข้อ 02 <span style={{ color: EL.cream, fontWeight: 400 }}>ส่งแค่นี้ก็พอแล้ว</span> ถ้ามีหลายเรื่อง ส่งได้ถึง 3 คลิป
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-2 pt-4 sm:flex-row sm:gap-6" style={{ borderTop: RULE }}>
        <span className="flex-none sm:w-[110px]"><Tag>ถ้ามีเวลา</Tag></span>
        <ul className="space-y-3">
          {optional.map((a) => (
            <li key={a.k}>
              <p className="text-[19px] leading-[1.4]" style={{ fontWeight: 400, color: EL.creamSoft }}>{a.k}</p>
              <p className="mt-0.5 text-[16px] leading-[1.5]" style={{ fontWeight: 300, color: EL.creamSoft }}>{a.v}</p>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

/** 02: the problem clip: what to talk through, and how to film it. */
function FilmBody({ accent, shown }: { accent: string; shown: readonly OwnerElement[] }) {
  return (
    <>
      <p className="text-[19px] leading-[1.55]" style={{ fontWeight: 400 }}>ไม่มีผิดถูก เล่าแบบที่คุณเห็นจริงได้เลย</p>
      <p className="mt-1 text-[17px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft }}>
        ถ้าเล่าครบ {QUESTIONS.length} เรื่องนี้ น้อง ๆ จะเข้าใจโจทย์ได้เร็วมาก
      </p>
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-5">
        {QUESTIONS.map((q, i) => (
          <div key={q.h} style={{ borderTop: `2px solid ${EL.cream}`, paddingTop: 12 }}>
            <Tag color={accent}>{i + 1}</Tag>
            <h3 className="mt-1 text-[21px] leading-[1.35]" style={{ fontWeight: 400 }}>{q.h}</h3>
            <p className="mt-1 text-[16px] leading-[1.5]" style={{ fontWeight: 300, color: EL.creamSoft }}>{q.p}</p>
          </div>
        ))}
      </div>
      <p className="mt-6 text-[17px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft, borderLeft: `3px solid ${accent}`, paddingLeft: 14 }}>
        ถ้ามีคนหรือพื้นที่ที่น้อง ๆ ไปคุยด้วยได้ บอกไว้ด้วยจะดีมาก น้อง ๆ มาจากทั่วประเทศ ปัญหาที่เจอได้หลายพื้นที่จะช่วยให้น้อง ๆ ได้ลองจริง
      </p>
      <TipBlock tag="ถ่าย" tips={TALK_TIPS} accent={accent} />
      <p className="mt-6 text-[17px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft, borderLeft: `3px solid ${accent}`, paddingLeft: 14 }}>
        เล่าที่ตัวปัญหา ไม่ต้องเอ่ยชื่อหรือกล่าวหาบริษัท หน่วยงาน หรือบุคคลใด
      </p>
      <p className="mt-3 text-[17px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft, borderLeft: `3px solid ${EL.flame}`, paddingLeft: 14 }}>
        <span style={{ color: EL.flame, fontWeight: 400 }}>ถ้ามีเด็กหรือนักเรียนในคลิป</span> รบกวนขออนุญาตผู้ปกครองเป็นลายลักษณ์อักษรก่อน หรือถ่ายแบบไม่เห็นหน้า
      </p>

      <h3 className="mt-12 text-[26px]" style={{ fontWeight: 400 }}>ถ่ายแบบนี้</h3>
      <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2">
        {PAIRS.map((p) => {
          const no = p.noWide ? WIDE : TALL;
          const ratio = TALL.w / TALL.h + no.w / no.h;
          return (
            <div key={p.ok}>
              {/* Both frames at the same height; tall pairs capped so they don't fill the phone. */}
              <div className="flex items-end gap-4" style={{ maxWidth: Math.round(230 * ratio) }}>
                <Frame scene={p.ok} size={TALL} good elements={shown} accent={accent} />
                <Frame scene={p.no} size={no} good={false} elements={shown} accent={accent} />
              </div>
              <p className="mt-4 text-[17px] leading-[1.5]" style={{ fontWeight: 300 }}>
                <span style={{ color: EL.toxicCyan }}>✓ {p.yes}</span>
                <span className="mx-2" style={{ color: EL.creamSoft }}>·</span>
                <span style={{ color: EL.flame }}>✗ {p.nope}</span>
              </p>
            </div>
          );
        })}
      </div>

      <TipBlock tag="เสียง" lead="ภาพไม่สวยยังพอแก้ได้ แต่เสียงไม่ชัดแก้ไม่ได้" tips={SOUND_TIPS} accent={accent} />
      <TipBlock tag="ไฟล์" tips={["ตั้งกล้องเป็น 1080p ก็พอ ไม่ต้อง 4K ไฟล์เล็กกว่ามาก อัปโหลดเร็วกว่า"]} accent={accent} />
    </>
  );
}

/** 03: the scenes guide, clips and photos of the place. */
function ScenesBody({ accent, shown }: { accent: string; shown: readonly OwnerElement[] }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 sm:gap-x-6">
        {SHOTS.map((s, i) => (
          <div key={s.scene} className="min-w-0">
            <div className="relative" style={{ outline: `2px solid ${EL.cream}`, outlineOffset: 3 }}>
              <PixelScene scene={s.scene} width={180} height={320} cell={4} elements={shown} accent={accent} />
              {s.video && <VideoOverlay time={s.video} />}
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <Tag color={accent}>{i + 1}</Tag>
              <Tag>{s.kind}</Tag>
            </div>
            <h3 className="mt-1 text-[20px] leading-[1.35]" style={{ fontWeight: 400 }}>{s.title}</h3>
            <p className="mt-1 text-[16px] leading-[1.5]" style={{ fontWeight: 300, color: EL.creamSoft }}>{s.body}</p>
          </div>
        ))}
      </div>
      <div className="mt-10 flex flex-col gap-2 pt-4 sm:flex-row sm:gap-6" style={{ borderTop: RULE }}>
        <span className="flex-none sm:w-[88px]"><Tag color={accent}>คลิปสั้น</Tag></span>
        <p className="text-[18px] leading-[1.55]" style={{ fontWeight: 300 }}>
          คลิปละ 5 ถึง 15 วินาที ถือมือถือนิ่ง ๆ ไม่ต้องพูดก็ได้ <span style={{ fontWeight: 400 }}>ทุกคลิปถ่ายแนวตั้ง</span> เราจะใช้ประกอบคลิปโจทย์และโพสต์
        </p>
      </div>
      <p className="mt-4 pt-4 text-[18px] leading-[1.55]" style={{ borderTop: RULE, fontWeight: 300, color: EL.creamSoft }}>
        <span style={{ color: EL.flame, fontWeight: 400 }}>ถ้ามีเด็กหรือนักเรียนในคลิปหรือรูป</span> รบกวนขออนุญาตผู้ปกครองก่อน หรือถ่ายแบบไม่เห็นหน้า
      </p>
    </>
  );
}

/** Top of the upload: back to the filming guide for anyone who hasn't filmed yet (FoldHashOpener opens 02 on the tap). */
function FilmGuidePointer() {
  return (
    <p className="mb-4 text-[17px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft }}>
      ยังไม่ได้ถ่าย{" "}
      <a href="#clip" className="underline underline-offset-4" style={{ color: EL.cream, fontWeight: 400 }}>
        ดูวิธีถ่ายที่ข้อ 02
      </a>
    </p>
  );
}

/** 04 without a signed link: send by LINE instead. */
function LineFallback() {
  return (
    <>
      <p className="text-[19px] leading-[1.6]" style={{ fontWeight: 300 }}>
        หรือส่งทาง LINE {HELP.lineId} แบบ <span style={{ fontWeight: 400 }}>“ไฟล์”</span> ไม่ใช่ส่งเป็นวิดีโอ ภาพจะได้ไม่แตก
      </p>
      <a
        href={HELP.lineUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-5 flex min-h-[56px] w-full items-center justify-center px-5 py-3 text-[20px] sm:w-auto sm:max-w-[360px]"
        style={{ background: EL.cream, color: EL.ink, fontWeight: 400 }}
      >
        เปิด LINE {HELP.lineId}
      </a>
    </>
  );
}

/** What the signed page knows about the org beyond its confirmation (page.tsx loads it). */
export type OwnerKitProgressData = {
  /** Problem clips (video files) already in the org's folder. */
  clips: number;
  /** The newest portrait and logo already sent (public URLs), if any. */
  slots?: Partial<Record<OwnerUploadSlot, string>>;
  /** False for a self-registered org staff haven't approved: no uploads until they do. */
  uploadsOpen: boolean;
  mentor: { cells: string[]; waiting: number; awaitingApproval: boolean };
};

export function OwnerKit({
  element,
  upload,
  linkBroken = false,
  confirmed = null,
  progress = null,
  prefill = null,
}: {
  element: OwnerElement | null;
  upload: { org: string; signature: string } | null;
  /** The URL had an upload signature that didn't check out (cut short when copied, or the wrong element). */
  linkBroken?: boolean;
  /** The org's newest saved confirmation (signed links only). */
  confirmed?: OwnerConfirmRecord | null;
  /** Uploads, approval and the Q&A time (signed links only). */
  progress?: OwnerKitProgressData | null;
  /** What staff already know, to start the confirm form with (only when nothing is saved yet). */
  prefill?: OwnerPrefill | null;
}) {
  const shown = element ? [element] : ALL_ELEMENTS;
  const accent = element ? ELEMENT_MARKS[element].color : "#ffd067";
  const elementTh = element ? ELEMENTAL.elements.find((e) => e.key === element)?.th : null;
  const due = formatThaiDate(DUE);
  const clips = progress?.clips ?? 0;
  const uploadsOpen = progress?.uploadsOpen ?? true;
  const open = ownerKitOpenFold({ signed: Boolean(upload), linkBroken, roles: confirmed?.roles ?? null, clips, uploadsOpen });
  const guideOpen = ownerKitGuideOpen({ signed: Boolean(upload), roles: confirmed?.roles ?? null, clips });

  /** What the 2026-11-25 invitation emails promised owners, nothing more. */
  const gets = [
    "ทีมน้อง ๆ ดูคลิปนี้เพื่อเข้าใจปัญหาจริงก่อนเริ่มคิด",
    `ชื่อองค์กรในฐานะเจ้าของโจทย์${elementTh ? `ธาตุ${elementTh}` : ""} บน passionseed.org/hackathon/elemental`,
    "1 โพสต์เล่าโจทย์บน Instagram และ TikTok ของเรา แท็กองค์กร",
    "สรุปผลงานของทีมที่ทำโจทย์ของคุณหลังจบงาน",
  ];

  // Reading for later, numbered 01 to 03 as the copy refers to them: closed until opened,
  // except 02, the filming guide, on a signed link until their clip is in.
  const reference = (
    <>
      <Fold lead={<Tag color={accent}>01</Tag>} title="สิ่งที่เราขอ" summary="คลิปเล่าโจทย์ 1 คลิป ส่งแค่นี้ก็พอแล้ว">
        <AsksBody accent={accent} upload={Boolean(upload)} />
        <TipBlock tag="ได้อะไร" tips={gets} accent={accent} />
      </Fold>
      <Fold
        id="clip"
        defaultOpen={guideOpen}
        lead={<Tag color={accent}>02</Tag>}
        title="คลิปเล่าโจทย์ ราว 1 นาที"
        summary="ถ่ายด้วยมือถือได้เลย ไม่ต้องตัดต่อ เกินนิดหน่อยไม่เป็นไร เราตัดให้"
      >
        <FilmBody accent={accent} shown={shown} />
      </Fold>
      <Fold lead={<Tag color={accent}>03</Tag>} title="คลิปและรูปของพื้นที่" summary="ถ้ามีเวลา ส่งไฟล์ต้นฉบับจากมือถือ ไม่ต้องแต่ง ไม่ต้องใส่ข้อความ">
        <ScenesBody accent={accent} shown={shown} />
      </Fold>
    </>
  );

  const hero = (
    <>
      <div className="mt-12 flex flex-wrap items-center gap-2">
        {shown.map((k) => (
          <ElementMark key={k} element={k} size={element ? 52 : 32} />
        ))}
      </div>
      <h1 className="mt-5 text-[44px] leading-[1.15] sm:text-[72px]" style={{ fontWeight: 200 }}>
        ชุดเจ้าของโจทย์
        <br />
        <span style={{ fontStyle: "italic", fontWeight: 300 }}>{ELEMENTAL.edition}</span> Hackathon
      </h1>
      <p className="mt-4 max-w-[640px] text-[19px] leading-[1.6] sm:text-[22px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
        ขอบคุณที่มาเป็นเจ้าของโจทย์ให้น้อง ๆ ม.3 ถึง ม.6 หน้านี้บอกทุกอย่างที่เราขอ ตัวอย่างวิธีถ่าย และที่อัปโหลดไฟล์
      </p>
    </>
  );

  if (upload) {
    // A signed link: what's left at the top, the two things to do, then the reading.
    const mentor = progress?.mentor ?? { cells: [], waiting: 0, awaitingApproval: false };
    return (
      <OwnerFrame tag={elementTh ? `ธาตุ${elementTh}` : "เจ้าของโจทย์"}>
        <FoldHashOpener />
        <OwnerKitProgress record={confirmed} clips={clips} photos={{ portrait: Boolean(progress?.slots?.portrait), logo: Boolean(progress?.slots?.logo) }}>
          {hero}
          <OwnerKitStatus
            accent={accent}
            due={due}
            mentorDays={MENTOR_DAYS}
            uploadsOpen={uploadsOpen}
            waitForApproval={UPLOADS_WAIT_FOR_APPROVAL}
            mentor={{ done: mentor.cells.length > 0, status: mentorStatusLine(mentor) }}
          />

          <div className="mt-10" style={{ borderBottom: RULE }}>
            <Fold
              id="confirm"
              defaultOpen={open === "confirm"}
              lead={<ConfirmLead accent={accent} />}
              title="เลือกว่าจะร่วมแบบไหน"
              summary={<ConfirmSummary fallback="เลือกได้หลายอย่าง เปลี่ยนทีหลังได้ทุกเมื่อ" />}
              indent
            >
              <ProgressConfirm org={upload.org} element={element} signature={upload.signature} due={due} accent={accent} prefill={prefill} />
            </Fold>
            <Fold
              id="upload"
              defaultOpen={open === "upload"}
              lead={<UploadLead accent={accent} />}
              title="อัปโหลดไฟล์"
              summary={<UploadSummary due={due} uploadsOpen={uploadsOpen} waitForApproval={UPLOADS_WAIT_FOR_APPROVAL} />}
              indent
            >
              <FilmGuidePointer />
              {uploadsOpen ? (
                <ProgressUploader org={upload.org} element={element} signature={upload.signature} due={due} sentSlots={progress?.slots} />
              ) : (
                <p className="px-4 py-3 text-[17px] leading-[1.55]" style={{ border: `1px solid ${EL.creamSoft}`, fontWeight: 300 }} role="status">
                  {UPLOADS_WAIT_FOR_APPROVAL}
                </p>
              )}
            </Fold>
          </div>

          <div className="mt-14" style={{ borderBottom: RULE }}>
            {reference}
          </div>
          <Help />
        </OwnerKitProgress>
      </OwnerFrame>
    );
  }

  // No signed link: the public guide, or a link that came out broken (said first, then the LINE fallback opens).
  const steps = ["ถ่ายคลิปเล่าปัญหาราว 1 นาที แนวตั้ง ด้วยมือถือ", "ส่งไฟล์ให้ทีมงานตามข้อ 04", `ภายใน ${due} ส่งก่อนได้ยิ่งดี`];
  return (
    <OwnerFrame tag={elementTh ? `ธาตุ${elementTh}` : "เจ้าของโจทย์"}>
      <FoldHashOpener />
      {hero}
      {linkBroken && (
        <div className="mt-6 max-w-[640px] px-4 py-4" style={{ border: `1px solid ${EL.flame}`, background: "rgba(30,28,26,0.6)" }} role="alert">
          <p className="text-[19px] leading-[1.6]" style={{ fontWeight: 400, color: EL.flame }}>
            ลิงก์อัปโหลดนี้ไม่ครบ ลองเปิดจากข้อความเดิมอีกครั้ง หรือทักทีมงานเพื่อขอลิงก์ใหม่
          </p>
          <a
            href="#upload"
            className="mt-4 flex min-h-[56px] w-full items-center justify-center px-5 py-3 text-[20px] sm:w-auto sm:max-w-[360px]"
            style={{ background: EL.cream, color: EL.ink, fontWeight: 400 }}
          >
            ส่งไฟล์ ↓
          </a>
        </div>
      )}
      <p className="mt-6 inline-block px-4 py-2 text-[18px] sm:text-[20px]" style={{ border: `1px solid ${accent}`, color: accent, fontWeight: 400 }}>
        ส่งภายใน {due}
      </p>
      <ol className="mt-6 max-w-[640px]">
        {steps.map((step, i) => (
          <li key={step} className="flex items-baseline gap-4 py-2.5 text-[19px] leading-[1.5]" style={{ borderTop: RULE, fontWeight: i === 0 ? 400 : 300 }}>
            <Tag color={accent}>{i + 1}</Tag>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 max-w-[640px] text-[17px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft }}>
        คลิปเดียวก็ครบแล้ว ถ่ายเสร็จส่งมาก่อนได้เลย รูปและอย่างอื่นค่อยส่งตามมา
      </p>

      <div className="mt-12" style={{ borderBottom: RULE }}>
        {reference}
        <Fold id="upload" defaultOpen={open === "upload"} lead={<Tag color={accent}>04</Tag>} title="อัปโหลดไฟล์" summary={`ส่งภายใน ${due}`}>
          <FilmGuidePointer />
          {!linkBroken && (
            <p className="mb-4 text-[19px] leading-[1.6]" style={{ fontWeight: 300 }}>
              ใช้ลิงก์อัปโหลดที่ทีมงานส่งให้องค์กรของคุณ
            </p>
          )}
          <LineFallback />
        </Fold>
      </div>
      <Help />
    </OwnerFrame>
  );
}
