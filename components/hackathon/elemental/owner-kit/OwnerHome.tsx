import type { ReactNode } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";
import type { OwnerConfirmRecord } from "@/lib/hackathon/elemental/owner-confirm";
import type { OwnerUploadedFile } from "@/lib/hackathon/elemental/owner-confirm-store";
import { ownerKitPath, type OwnerElement } from "@/lib/hackathon/elemental/owner-link";
import type { OwnerMentorView } from "@/lib/hackathon/elemental/owner-mentor-store";
import { ownerChoicesLine, UPLOADS_WAIT_FOR_APPROVAL } from "@/lib/hackathon/elemental/owner-register";
import { formatFileSize, latestSlotFiles, OWNER_SLOT_LABEL, ownerUploadSlot, shortName } from "@/lib/hackathon/elemental/owner-upload";

import { Fold } from "./Fold";
import { FoldHashOpener } from "./FoldHashOpener";
import { DoneBox, doneMark } from "./kit-ui";
import { OpenItemLink } from "./OpenItemLink";
import { OwnerConfirm } from "./OwnerConfirm";
import { OwnerEmailNotice, type OwnerEmailStatus } from "./OwnerEmailNotice";
import { OwnerFrame, RULE, Tag } from "./OwnerFrame";
import { DUE, Help, MENTOR_DAYS } from "./OwnerKit";
import { OWNER_QA_PICK_TITLE } from "@/lib/hackathon/elemental/owner-qa";
import { OwnerMentorPicker } from "./OwnerMentorPicker";
import { clipsSentLine, mentorStatusLine, ownerHomeOpenItem, photosDone, photosLine, photosSent, placeImages, VIDEO, type OwnerHomeItem } from "./owner-progress";
import { OwnerUploader } from "./OwnerUploader";
import { ElementMark } from "./PixelArt";
import { ELEMENT_MARKS } from "./scenes";

const dayText = (iso: string) =>
  new Date(iso).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

type Item = {
  id: OwnerHomeItem | "place";
  title: string;
  when: string;
  done: boolean;
  optional?: boolean;
  status: string;
  body: ReactNode;
};

/** One checklist row: a tick box, the task and its state, opening to the tool for it. */
function ChecklistItem({ item, accent, open }: { item: Item; accent: string; open: boolean }) {
  return (
    <li>
      <Fold
        id={item.id}
        defaultOpen={open}
        lead={<DoneBox mark={doneMark(item)} accent={accent} />}
        title={item.title}
        when={item.when}
        summary={item.status}
        indent
      >
        {item.body}
      </Fold>
    </li>
  );
}

function UploadedList({ files }: { files: OwnerUploadedFile[] }) {
  if (files.length === 0) return null;
  return (
    <ul className="mb-5">
      {files.map((f) => {
        const slot = ownerUploadSlot(f.key);
        return (
        <li key={f.key} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2 text-[16px]" style={{ borderTop: RULE, fontWeight: 300 }}>
          <a href={f.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4" style={{ color: EL.cream }}>
            {shortName(f.key)}
          </a>
          {slot && <span style={{ color: EL.toxicCyan }}>{OWNER_SLOT_LABEL[slot]}</span>}
          <span style={{ color: EL.creamSoft }}>
            {formatFileSize(f.size)}
            {f.uploadedAt ? ` · ${dayText(f.uploadedAt)}` : ""}
          </span>
        </li>
        );
      })}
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
  const images = placeImages(uploads);
  const photos = photosSent(uploads.map((f) => f.key));
  const slotFiles = latestSlotFiles(uploads);
  const sentSlots = { portrait: slotFiles.portrait?.url, logo: slotFiles.logo?.url };
  const waiting = (
    <p className="mt-3 px-4 py-3 text-[17px] leading-[1.55]" style={{ border: `1px solid ${EL.creamSoft}`, fontWeight: 300 }} role="status">
      {UPLOADS_WAIT_FOR_APPROVAL}
    </p>
  );
  // The clip item's uploader leaves out the photo slots: they have their own item below.
  const uploader = uploadsOpen ? <OwnerUploader org={org} element={element} signature={signature} due={due} slots="none" /> : waiting;
  const guideLink = (
    <a href={guide} className="inline-block min-h-[44px] py-2 text-[17px] underline underline-offset-4" style={{ color: EL.cream, fontWeight: 400 }}>
      วิธีถ่ายคลิป
    </a>
  );

  const waitingBookings = mentor.bookings.filter((b) => b.status === "pending").length;
  const items: Item[] = [];
  if (roles?.mentor) {
    const awaitingApproval = mentor.mentorId ? !mentor.approved : selfRegistered;
    items.push({
      id: "mentor",
      title: OWNER_QA_PICK_TITLE,
      when: MENTOR_DAYS,
      done: mentor.cells.length > 0,
      status: mentorStatusLine({ cells: mentor.cells, waiting: waitingBookings, awaitingApproval }),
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
      status: videos.length > 0 ? clipsSentLine(videos.length) : "ราว 1 นาที แนวตั้ง ถ่ายด้วยมือถือได้เลย",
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
    id: "photos",
    title: "รูปคนเล่าและโลโก้",
    when: `ภายใน ${due}`,
    done: photosDone(photos),
    status: photosLine(photos),
    body: (
      <>
        <p className="text-[17px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft }}>
          ไว้ใส่ชื่อและรูปของคุณใต้คลิปให้ถูก และแท็กองค์กรในโพสต์ ส่งใหม่เมื่อไหร่ เราใช้รูปล่าสุด
        </p>
        {uploadsOpen ? <OwnerUploader org={org} element={element} signature={signature} due={due} slots="only" sentSlots={sentSlots} /> : waiting}
      </>
    ),
  });
  items.push({
    id: "choices",
    title: "สิ่งที่คุณเลือก",
    when: "เปลี่ยนได้ทุกเมื่อ",
    done: Boolean(confirmed),
    status: roles ? ownerChoicesLine(roles) : "ยังไม่ได้เลือก เลือกว่าจะร่วมแบบไหน",
    body: <OwnerConfirm org={org} element={element} signature={signature} due={due} saved={confirmed} accent={accent} mentorOnly={mentorOnly} />,
  });

  const title = confirmed?.credit ?? orgName ?? "หน้าเจ้าของโจทย์";
  const left = items.filter((i) => !i.done && !i.optional).length;
  // One item open on arrival, picked by what's left (Big, 2026-12-01); a #link opens its own.
  const open = ownerHomeOpenItem({
    roles: roles ?? null,
    clips: videos.length,
    uploadsOpen,
    mentorCells: mentor.cells.length,
    mentorWaiting: waitingBookings,
    photos,
  });

  return (
    <OwnerFrame tag={elementTh ? `ธาตุ${elementTh}` : mentorOnly ? "Mentor" : "เจ้าของโจทย์"}>
      <FoldHashOpener />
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
        <span className="text-[16px]" style={{ fontWeight: 300, color: EL.creamSoft }}>ทำข้อไหนก่อนก็ได้ กลับมาทำทีหลังได้</span>
      </div>
      <ul className="mt-3" style={{ borderBottom: RULE }}>
        {items.map((item) => (
          <ChecklistItem key={item.id} item={item} accent={accent} open={item.id === open} />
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
