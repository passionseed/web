"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import type { OwnerConfirmRecord } from "@/lib/hackathon/elemental/owner-confirm";
import type { OwnerElement } from "@/lib/hackathon/elemental/owner-link";
import type { OwnerPrefill } from "@/lib/hackathon/elemental/owner-prefill";

import { DoneBox, doneMark, RULE, Tag, type DoneMark } from "./kit-ui";
import { OWNER_DASHBOARD_PATH, OwnerConfirm } from "./OwnerConfirm";
import { OwnerUploader } from "./OwnerUploader";
import type { OwnerUploadSlot } from "@/lib/hackathon/elemental/owner-upload";

import { clipAsked, clipsSentLine, countClips, photosDone, photosLine, photosSent, rolesLine, type PhotosSent } from "./owner-progress";
import { OWNER_QA_PICK_TITLE } from "@/lib/hackathon/elemental/owner-qa";

/**
 * The signed owner kit's live progress: the saved confirmation and how many
 * clips have arrived. Starts from the server and updates when the owner saves
 * or uploads on this page, so the status block and the fold summaries tick
 * without a reload. The folds themselves stay as the reader left them.
 */

type Progress = {
  record: OwnerConfirmRecord | null;
  clips: number;
  photos: PhotosSent;
  setRecord: (record: OwnerConfirmRecord) => void;
  addUploads: (keys: string[]) => void;
};

const ProgressContext = createContext<Progress | null>(null);

function useProgress(): Progress {
  const value = useContext(ProgressContext);
  if (!value) throw new Error("OwnerKitProgress is missing");
  return value;
}

export function OwnerKitProgress({
  record: initialRecord,
  clips: initialClips,
  photos: initialPhotos = { portrait: false, logo: false },
  children,
}: {
  record: OwnerConfirmRecord | null;
  clips: number;
  photos?: PhotosSent;
  children: ReactNode;
}) {
  const [record, setRecord] = useState(initialRecord);
  const [clips, setClips] = useState(initialClips);
  const [photos, setPhotos] = useState(initialPhotos);
  const addUploads = (keys: string[]) => {
    setClips((n) => n + countClips(keys));
    setPhotos((p) => photosSent(keys, p));
  };
  return <ProgressContext.Provider value={{ record, clips, photos, setRecord, addUploads }}>{children}</ProgressContext.Provider>;
}

type Line = { key: string; href: string; title: string; when?: string; mark: DoneMark; status: string; away?: boolean };

/** The clip line under its title: sent, waiting for approval, or how to film it. */
function clipStatus(clips: number, uploadsOpen: boolean, waitForApproval: string): string {
  if (clips > 0) return clipsSentLine(clips);
  if (!uploadsOpen) return waitForApproval;
  return "ราว 1 นาที แนวตั้ง ถ่ายด้วยมือถือได้เลย";
}

/**
 * "What we need from you", at the top of a signed link: confirm, the clip if
 * it's on their list, and a Q&A time if they host one. Each line opens its
 * section; the Q&A picker lives on the owner page, so that line goes there.
 */
export function OwnerKitStatus({
  accent,
  due,
  mentorDays,
  uploadsOpen,
  waitForApproval,
  mentor,
}: {
  accent: string;
  due: string;
  mentorDays: string;
  uploadsOpen: boolean;
  /** Shown instead of the upload for a self-registered org staff haven't approved yet. */
  waitForApproval: string;
  mentor: { done: boolean; status: string };
}) {
  const { record, clips, photos } = useProgress();
  const roles = record?.roles ?? null;
  const lines: Line[] = [
    {
      key: "confirm",
      href: "#confirm",
      title: "เลือกว่าจะร่วมแบบไหน",
      mark: doneMark({ done: Boolean(record) }),
      status: roles ? rolesLine(roles) : "ยังไม่ได้เลือก",
    },
  ];
  if (clipAsked(roles)) {
    lines.push({
      key: "clip",
      href: "#upload",
      title: "ส่งคลิปเล่าโจทย์",
      when: `ภายใน ${due}`,
      mark: doneMark({ done: clips > 0 }),
      status: clipStatus(clips, uploadsOpen, waitForApproval),
    });
  }
  lines.push({
    key: "photos",
    href: "#upload",
    title: "รูปคนเล่าและโลโก้",
    when: `ภายใน ${due}`,
    mark: doneMark({ done: photosDone(photos) }),
    status: uploadsOpen || photosDone(photos) ? photosLine(photos) : waitForApproval,
  });
  if (roles?.mentor) {
    lines.push({
      key: "mentor",
      href: OWNER_DASHBOARD_PATH,
      title: OWNER_QA_PICK_TITLE,
      when: mentorDays,
      mark: doneMark({ done: mentor.done }),
      status: mentor.status,
      away: true,
    });
  }
  const left = lines.filter((l) => l.mark === "todo").length;

  return (
    <div className="mt-8 px-4 pb-2 pt-4 sm:px-6" style={{ border: RULE, background: "rgba(30,28,26,0.6)" }} data-owner-status>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <Tag color={accent} size={16}>{left === 0 ? "ครบแล้ว" : `เหลือ ${left} ข้อ`}</Tag>
        <span className="text-[16px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
          ทำข้อไหนก่อนก็ได้ กลับมาทำทีหลังได้
        </span>
      </div>
      <ul className="mt-3">
        {lines.map((l) => (
          <li key={l.key} style={{ borderTop: RULE }}>
            <a href={l.href} className="flex min-h-[56px] items-start gap-3 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" style={{ outlineColor: EL.cream }}>
              <DoneBox mark={l.mark} accent={accent} />
              <span className="min-w-0 flex-1">
                <span className="block text-[19px] leading-[1.4]" style={{ fontWeight: 400 }}>
                  {l.title}
                  {l.when && <span style={{ fontWeight: 300, color: EL.creamSoft }}> ({l.when})</span>}
                </span>
                <span className="mt-0.5 block text-[16px] leading-[1.5]" style={{ fontWeight: 300, color: EL.creamSoft }}>
                  {l.status}
                </span>
              </span>
              <span className="mt-0.5 flex-none text-[19px]" style={{ color: l.mark === "todo" ? EL.cream : EL.creamSoft }} aria-hidden="true">
                {l.away ? "→" : "↓"}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The confirm fold's tick box and closed summary. */
export function ConfirmLead({ accent }: { accent: string }) {
  const { record } = useProgress();
  return <DoneBox mark={doneMark({ done: Boolean(record) })} accent={accent} />;
}

export function ConfirmSummary({ fallback }: { fallback: string }) {
  const { record } = useProgress();
  return <>{record ? rolesLine(record.roles) : fallback}</>;
}

/** The upload fold's tick box and closed summary: optional once they've unticked the clip. */
export function UploadLead({ accent }: { accent: string }) {
  const { record, clips } = useProgress();
  return <DoneBox mark={doneMark({ done: clips > 0, optional: !clipAsked(record?.roles) })} accent={accent} />;
}

export function UploadSummary({ due, uploadsOpen, waitForApproval }: { due: string; uploadsOpen: boolean; waitForApproval: string }) {
  const { record, clips } = useProgress();
  if (!uploadsOpen) return <>{waitForApproval}</>;
  if (clips > 0) return <>{clipsSentLine(clips)}</>;
  return <>{clipAsked(record?.roles) ? `ส่งภายใน ${due}` : "รูปหรือคลิปสั้นของพื้นที่จริง ช่วยให้น้อง ๆ เห็นภาพ"}</>;
}

/** The confirm form, ticking the status when it saves. */
export function ProgressConfirm(props: { org: string; element: OwnerElement | null; signature: string; due: string; accent: string; prefill?: OwnerPrefill | null }) {
  const { record, setRecord } = useProgress();
  return <OwnerConfirm {...props} saved={record} onSaved={setRecord} />;
}

/** The upload form, counting clips and the portrait and logo into the status as they arrive. */
export function ProgressUploader(props: {
  org: string;
  element: OwnerElement | null;
  signature: string;
  due: string;
  sentSlots?: Partial<Record<OwnerUploadSlot, string>>;
}) {
  const { addUploads } = useProgress();
  return <OwnerUploader {...props} onUploaded={addUploads} />;
}
