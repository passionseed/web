import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";
import type { OwnerConfirmRecord } from "@/lib/hackathon/elemental/owner-confirm";
import type { OwnerUploadedFile } from "@/lib/hackathon/elemental/owner-confirm-store";
import { ownerKitPath, type OwnerElement } from "@/lib/hackathon/elemental/owner-link";
import { formatFileSize, shortName } from "@/lib/hackathon/elemental/owner-upload";

import { OwnerConfirm } from "./OwnerConfirm";
import { OwnerFrame, RULE, Section, Tag } from "./OwnerFrame";
import { DUE, Help, MENTOR_DAYS } from "./OwnerKit";
import { OwnerUploader } from "./OwnerUploader";
import { ElementMark } from "./PixelArt";
import { ELEMENT_MARKS } from "./scenes";

const dayText = (iso: string) =>
  new Date(iso).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/**
 * A problem owner's own page, after email login (Big, 2026-11-30): what they
 * signed up for, their clip, and what's next. Mentor times and judging are
 * placeholders until those are built.
 */
export function OwnerDashboard({
  org,
  element,
  signature,
  confirmed,
  uploads,
}: {
  org: string;
  element: OwnerElement | null;
  /** The org's owner-kit signature, so the upload and confirm forms work here too. */
  signature: string;
  confirmed: OwnerConfirmRecord | null;
  uploads: OwnerUploadedFile[];
}) {
  const accent = element ? ELEMENT_MARKS[element].color : "#ffd067";
  const elementTh = element ? ELEMENTAL.elements.find((e) => e.key === element)?.th : null;
  const due = formatThaiDate(DUE);
  const roles = confirmed?.roles;
  const lastUpload = uploads.at(-1);

  let judgeText = "ไม่ได้เลือก";
  if (roles?.judge) {
    const how = roles.demoDay ? "ร่วมตัดสิน และมา Demo Day ส. 12 ธ.ค. ตึก CSII จุฬาฯ" : "ร่วมตัดสินทางออนไลน์";
    judgeText = `${how} คลิปผลงานที่ต้องดูจะขึ้นที่หน้านี้หลังจบงาน`;
  }

  const status = [
    {
      k: "คลิปเล่าโจทย์",
      v: lastUpload
        ? `ส่งแล้ว ${uploads.length} ไฟล์ ล่าสุด ${lastUpload.uploadedAt ? dayText(lastUpload.uploadedAt) : ""}`
        : `ยังไม่ได้ส่ง ส่งภายใน ${due}`,
      done: Boolean(lastUpload),
    },
    {
      k: "ร่วมตัดสิน",
      v: judgeText,
      done: Boolean(roles?.judge),
    },
    {
      k: "Mentor",
      v: roles?.mentor ? `ช่วง ${MENTOR_DAYS} เลือกวันและเวลาได้ที่หน้านี้ เร็ว ๆ นี้` : "ไม่ได้เลือก",
      done: Boolean(roles?.mentor),
    },
  ];

  return (
    <OwnerFrame tag={elementTh ? `ธาตุ${elementTh}` : "เจ้าของโจทย์"}>
      {element && (
        <div className="mt-12">
          <ElementMark element={element} size={52} />
        </div>
      )}
      <h1 className="mt-5 text-[44px] leading-[1.15] sm:text-[64px]" style={{ fontWeight: 200 }}>
        {confirmed?.credit ?? "หน้าเจ้าของโจทย์"}
      </h1>
      <p className="mt-3 text-[19px] leading-[1.6] sm:text-[22px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
        เจ้าของโจทย์{elementTh ? `ธาตุ${elementTh}` : ""} <span style={{ fontStyle: "italic" }}>{ELEMENTAL.edition}</span> Hackathon
      </p>
      <form action="/hackathon/elemental/owner/logout" method="post" className="mt-3">
        <button type="submit" className="min-h-[44px] text-[16px] underline underline-offset-4" style={{ fontWeight: 300, color: EL.creamSoft }}>
          ออกจากระบบ
        </button>
      </form>

      {!confirmed && (
        <a
          href="#confirm"
          className="mt-6 flex min-h-[56px] w-full items-center justify-center px-5 py-3 text-[20px] sm:w-auto sm:max-w-[360px]"
          style={{ background: EL.cream, color: EL.ink, fontWeight: 400 }}
        >
          เลือกว่าจะร่วมแบบไหน ↓
        </a>
      )}

      <Section tag="01" title="สถานะของคุณ" accent={accent}>
        <ul>
          {status.map((row) => (
            <li key={row.k} className="flex flex-col gap-1 py-3 sm:flex-row sm:gap-6" style={{ borderTop: RULE }}>
              <span className="flex-none sm:w-[150px]">
                <Tag color={row.done ? accent : undefined}>{row.k}</Tag>
              </span>
              <span className="text-[18px] leading-[1.55]" style={{ fontWeight: row.done ? 400 : 300, color: row.done ? EL.cream : EL.creamSoft }}>
                {row.v}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="upload" tag="02" title="อัปโหลดไฟล์" sub={`ส่งภายใน ${due}`} accent={accent}>
        {uploads.length > 0 && (
          <ul className="mb-6">
            {uploads.map((f) => (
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
        )}
        <OwnerUploader org={org} element={element} signature={signature} due={due} />
        <p className="mt-4 text-[16px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
          วิธีถ่ายและสิ่งที่เราขอ ดูได้ใน{" "}
          <a href={ownerKitPath(org, element, signature)} className="underline underline-offset-4" style={{ color: EL.cream }}>
            ชุดเจ้าของโจทย์
          </a>
        </p>
      </Section>

      <Section id="confirm" tag="03" title="สิ่งที่คุณเลือก" sub="เลือกได้หลายอย่าง เปลี่ยนทีหลังได้ทุกเมื่อ" accent={accent}>
        <OwnerConfirm org={org} element={element} signature={signature} due={due} saved={confirmed} accent={accent} />
        <Help />
      </Section>
    </OwnerFrame>
  );
}
