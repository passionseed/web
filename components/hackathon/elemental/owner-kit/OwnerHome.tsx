import type { ReactNode } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";
import type { OwnerConfirmRecord } from "@/lib/hackathon/elemental/owner-confirm";
import type { OwnerUploadedFile } from "@/lib/hackathon/elemental/owner-confirm-store";
import { ownerKitPath, type OwnerElement } from "@/lib/hackathon/elemental/owner-link";
import { mentorCellsSummary } from "@/lib/hackathon/elemental/owner-mentor";
import type { OwnerMentorView } from "@/lib/hackathon/elemental/owner-mentor-store";
import { ownerChoicesLine, UPLOADS_WAIT_FOR_APPROVAL } from "@/lib/hackathon/elemental/owner-register";
import { formatFileSize, shortName } from "@/lib/hackathon/elemental/owner-upload";

import { OpenItemLink } from "./OpenItemLink";
import { OwnerConfirm } from "./OwnerConfirm";
import { OwnerEmailNotice, type OwnerEmailStatus } from "./OwnerEmailNotice";
import { OwnerFrame, RULE, Tag } from "./OwnerFrame";
import { DUE, Help, MENTOR_DAYS } from "./OwnerKit";
import { OwnerMentorPicker } from "./OwnerMentorPicker";
import { OwnerUploader } from "./OwnerUploader";
import { ElementMark } from "./PixelArt";
import { ELEMENT_MARKS } from "./scenes";

const VIDEO = /\.(mp4|mov|m4v|webm|3gp)$/i;
const IMAGE = /\.(jpe?g|png|webp|heic|heif)$/i;

const dayText = (iso: string) =>
  new Date(iso).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

type Item = {
  id: string;
  title: string;
  when: string;
  done: boolean;
  optional?: boolean;
  status: string;
  open?: boolean;
  body: ReactNode;
};

/** One checklist row: a tick box, the task and its state, opening to the tool for it. */
function ChecklistItem({ item, accent }: { item: Item; accent: string }) {
  const mark = item.done ? "ทำแล้ว" : item.optional ? "ไม่บังคับ" : "ยังไม่ได้ทำ";
  return (
    <li style={{ borderTop: RULE }}>
      <details id={item.id} open={item.open} className="group scroll-mt-6">
        <summary className="flex min-h-[64px] cursor-pointer list-none items-start gap-3 py-4 [&::-webkit-details-marker]:hidden">
          <span
            className="mt-1 flex h-6 w-6 flex-none items-center justify-center text-[15px] leading-none"
            style={{ border: `1.5px solid ${item.done ? accent : "rgba(243,239,230,0.6)"}`, background: item.done ? accent : "transparent", color: EL.ink }}
            aria-hidden="true"
          >
            {item.done ? "✓" : ""}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[20px] leading-[1.35] sm:text-[22px]" style={{ fontWeight: 400 }}>
              {item.title} <span style={{ fontWeight: 300, color: EL.creamSoft }}>({item.when})</span>
            </span>
            <span className="mt-0.5 block text-[16px] leading-[1.5]" style={{ fontWeight: 300, color: EL.creamSoft }}>
              <span className="sr-only">{mark}: </span>
              {item.status}
            </span>
          </span>
          <span className="mt-1 flex-none text-[15px] underline underline-offset-4 group-open:hidden" style={{ fontWeight: 300, color: EL.cream }}>
            เปิด
          </span>
          <span className="mt-1 hidden flex-none text-[15px] underline underline-offset-4 group-open:inline" style={{ fontWeight: 300, color: EL.creamSoft }}>
            ปิด
          </span>
        </summary>
        <div className="pb-8 sm:pl-9">{item.body}</div>
      </details>
    </li>
  );
}

function UploadedList({ files }: { files: OwnerUploadedFile[] }) {
  if (files.length === 0) return null;
  return (
    <ul className="mb-5">
      {files.map((f) => (
        <li key={f.key} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2 text-[16px]" style={{ borderTop: RULE, fontWeight: 300 }}>
          <a href={f.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4" style={{ color: EL.cream }}>
            {shortName(f.key)}
          </a>
          <span style={{ color: EL.creamSoft }}>
            {formatFileSize(f.size)}
            {f.uploadedAt ? ` · ${dayText(f.uploadedAt)}` : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * A problem owner's home after email login (Big, 2026-11-30): a short
 * checklist, only the items that apply to what they chose, each doable later.
 * The filming guide stays on the owner kit, one link away.
 */
export function OwnerHome({
  org,
  element,
  signature,
  confirmed,
  uploads,
  mentor,
  selfRegistered,
  uploadsOpen = true,
  mentorOnly,
  orgName,
  discordUrl,
  welcome,
  teams = null,
  emailStatus = null,
}: {
  org: string;
  element: OwnerElement | null;
  /** The org's owner-kit signature, so the upload and confirm forms work here too. */
  signature: string;
  confirmed: OwnerConfirmRecord | null;
  uploads: OwnerUploadedFile[];
  mentor: OwnerMentorView;
  selfRegistered: boolean;
  /** False for a self-registered org staff haven't approved yet: no uploads until they do. */
  uploadsOpen?: boolean;
  mentorOnly: boolean;
  orgName: string | null;
  discordUrl: string | null;
  welcome: boolean;
  /** "Your teams" (OwnerTeams), first once the event is on, else after the checklist. */
  teams?: { node: ReactNode; first: boolean } | null;
  /** Back from the link that confirms a new login email. */
  emailStatus?: OwnerEmailStatus | null;
}) {
  const accent = element ? ELEMENT_MARKS[element].color : EL.flameCore;
  const elementTh = element ? ELEMENTAL.elements.find((e) => e.key === element)?.th : null;
  const due = formatThaiDate(DUE);
  const roles = confirmed?.roles;
  const guide = ownerKitPath(org, element, signature);
  const videos = uploads.filter((f) => VIDEO.test(f.key));
  const images = uploads.filter((f) => IMAGE.test(f.key));
  const uploader = uploadsOpen ? (
    <OwnerUploader org={org} element={element} signature={signature} due={due} />
  ) : (
    <p className="mt-3 px-4 py-3 text-[17px] leading-[1.55]" style={{ border: `1px solid ${EL.creamSoft}`, fontWeight: 300 }} role="status">
      {UPLOADS_WAIT_FOR_APPROVAL}
    </p>
  );
  const guideLink = (
    <a href={guide} className="inline-block min-h-[44px] py-2 text-[17px] underline underline-offset-4" style={{ color: EL.cream, fontWeight: 400 }}>
      วิธีถ่ายคลิป
    </a>
  );

  const items: Item[] = [];
  if (roles?.mentor) {
    const waitingBookings = mentor.bookings.filter((b) => b.status === "pending").length;
    const awaitingApproval = mentor.mentorId ? !mentor.approved : selfRegistered;
    items.push({
      id: "mentor",
      title: "เลือกเวลา Mentor",
      when: MENTOR_DAYS,
      done: mentor.cells.length > 0,
      status: [
        mentorCellsSummary(mentor.cells),
        waitingBookings > 0 ? `มีนัดรอคุณรับ ${waitingBookings} นัด` : null,
        mentor.cells.length > 0 && awaitingApproval ? "รอทีมงานยืนยัน" : null,
      ]
        .filter(Boolean)
        .join(" · "),
      open: waitingBookings > 0,
      body: (
        <OwnerMentorPicker
          initialCells={mentor.cells}
          awaitingApproval={awaitingApproval}
          bookings={mentor.bookings}
          discordUrl={discordUrl}
          accent={accent}
        />
      ),
    });
  }
  if (roles?.clip) {
    items.push({
      id: "clip",
      title: "ส่งคลิปเล่าโจทย์",
      when: `ภายใน ${due}`,
      done: videos.length > 0,
      status: videos.length > 0 ? `ส่งแล้ว ${videos.length} คลิป ส่งเพิ่มได้` : "ราว 1 นาที แนวตั้ง ถ่ายด้วยมือถือได้เลย",
      body: (
        <>
          <p className="text-[17px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            เล่าว่าใครเจอปัญหานี้ ทำไมยังแก้ไม่ได้ และอยากชวนน้อง ๆ คิดเรื่องอะไร ไม่มีผิดถูก
          </p>
          {guideLink}
          <div className="mt-4">
            <UploadedList files={uploads} />
            {uploader}
          </div>
        </>
      ),
    });
  }
  if (!mentorOnly) {
    items.push({
      id: "place",
      title: "รูปหรือวิดีโอสถานที่",
      when: "ไม่บังคับ",
      optional: true,
      done: images.length > 0 || videos.length > 1,
      status: images.length > 0 ? `ส่งรูปแล้ว ${images.length} รูป` : "รูปหรือคลิปสั้นของพื้นที่จริง ช่วยให้น้อง ๆ เห็นภาพ",
      body: (
        <>
          <p className="text-[17px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            2 ถึง 3 คลิป คลิปละ 5 ถึง 15 วินาที หรือรูปของพื้นที่ ถ่ายแนวตั้ง ส่งไฟล์จากมือถือได้เลย ไม่ต้องแต่ง ถ้ามีเด็กในภาพ ขออนุญาตผู้ปกครองก่อน หรือถ่ายแบบไม่เห็นหน้า
          </p>
          {roles?.clip ? (
            <p className="mt-3 text-[17px]" style={{ fontWeight: 300 }}>
              ส่งได้ที่ช่องอัปโหลดเดียวกับ <OpenItemLink target="clip">ส่งคลิปเล่าโจทย์</OpenItemLink>
            </p>
          ) : (
            <>
              {guideLink}
              <div className="mt-4">
                <UploadedList files={uploads} />
                {uploader}
              </div>
            </>
          )}
        </>
      ),
    });
  }
  items.push({
    id: "choices",
    title: "สิ่งที่คุณเลือก",
    when: "เปลี่ยนได้ทุกเมื่อ",
    done: Boolean(confirmed),
    status: roles ? ownerChoicesLine(roles) : "ยังไม่ได้เลือก เลือกว่าจะร่วมแบบไหน",
    open: !confirmed,
    body: <OwnerConfirm org={org} element={element} signature={signature} due={due} saved={confirmed} accent={accent} mentorOnly={mentorOnly} />,
  });

  const title = confirmed?.credit ?? orgName ?? "หน้าเจ้าของโจทย์";
  const left = items.filter((i) => !i.done && !i.optional).length;

  return (
    <OwnerFrame tag={elementTh ? `ธาตุ${elementTh}` : mentorOnly ? "Mentor" : "เจ้าของโจทย์"}>
      <div className="mt-10 flex items-center gap-4">
        {element && <ElementMark element={element} size={40} />}
        <div className="min-w-0">
          <h1 className="text-[34px] leading-[1.2] sm:text-[48px]" style={{ fontWeight: 200 }}>
            {title}
          </h1>
          <p className="mt-1 text-[17px] leading-[1.5]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            {mentorOnly ? "Mentor" : `เจ้าของโจทย์${elementTh ? `ธาตุ${elementTh}` : ""}`} <span style={{ fontStyle: "italic" }}>{ELEMENTAL.edition}</span> Hackathon
          </p>
        </div>
      </div>

      {welcome && (
        <p className="mt-6 px-4 py-3 text-[17px]" style={{ border: `1px solid ${EL.toxicCyan}`, color: EL.toxicCyan, fontWeight: 400 }} role="status">
          ลงทะเบียนเรียบร้อย ขอบคุณที่มาร่วมกับเรา
        </p>
      )}
      {emailStatus && <OwnerEmailNotice status={emailStatus} />}

      {teams?.first && teams.node}

      <div className="mt-8 flex items-baseline justify-between gap-4">
        <Tag color={accent}>{left === 0 ? "ครบแล้ว" : `เหลือ ${left} ข้อ`}</Tag>
        <span className="text-[15px]" style={{ fontWeight: 300, color: EL.creamSoft }}>ทำข้อไหนก่อนก็ได้ กลับมาทำทีหลังได้</span>
      </div>
      <ul className="mt-3" style={{ borderBottom: RULE }}>
        {items.map((item) => (
          <ChecklistItem key={item.id} item={item} accent={accent} />
        ))}
      </ul>

      {teams && !teams.first && teams.node}

      <Help />
      <form action="/hackathon/elemental/owner/logout" method="post" className="mt-4">
        <button type="submit" className="min-h-[44px] text-[16px] underline underline-offset-4" style={{ fontWeight: 300, color: EL.creamSoft }}>
          ออกจากระบบ
        </button>
      </form>
    </OwnerFrame>
  );
}
