import type { ElementKey } from "@/components/hackathon/elemental/media";
import { ElementIcon } from "@/components/hackathon/poster/elemental/element-icons";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { CERT_COPY, teamLine } from "@/lib/hackathon/elemental/certificate";

import { accent, elementPhoto, elementWords } from "./ui";

/** A deterministic pixel edge for the preview's photo strip. */
const EDGE = [3, 1, 2, 0, 2, 3, 1, 1, 0, 2, 3, 2, 0, 1, 2, 3];

/**
 * A small live copy of the certificate on the name step, so the student sees
 * their name set in Trirong as they type. The real file is drawn on the
 * server (lib/og/elemental-certificate.ts) with the same layout.
 */
export function NamePreview({ name, teamName, element }: { name: string; teamName: string | null; element: ElementKey | null }) {
  const words = elementWords(element);
  const color = accent(element);
  return (
    <figure aria-label="ตัวอย่างเกียรติบัตร" className="relative overflow-hidden rounded-lg shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)]" style={{ aspectRatio: "1754 / 1240", backgroundColor: EL.cream, color: EL.ink }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the element's scene photo */}
      <img src={elementPhoto(element)} alt="" className="absolute inset-y-0 left-0 h-full w-[34%] object-cover" style={{ filter: "saturate(0.7)" }} />
      <div className="absolute inset-y-0 left-[34%] flex w-[5%] flex-col" aria-hidden="true">
        {EDGE.map((n, i) => (
          <div key={i} className="flex flex-1">
            {Array.from({ length: 4 }, (_, j) => (
              <span key={j} className="flex-1" style={{ backgroundColor: j < n ? color : "transparent", opacity: j < n ? 1 - j * 0.25 : 0 }} />
            ))}
          </div>
        ))}
      </div>
      <div className="absolute bottom-[6%] left-[3.5%]">
        {element && <ElementIcon element={element} size={22} id="preview-icon" />}
        {words && (
          <p className="mt-1 text-[clamp(12px,3.2vw,18px)] leading-normal" style={{ fontFamily: EL_FONT.display, fontWeight: 200, color: EL.cream }}>
            {words.th}
          </p>
        )}
      </div>
      <div className="absolute inset-y-0 left-[43%] right-[5.5%] flex flex-col justify-center">
        <p className="text-[clamp(16px,5vw,30px)] leading-tight" style={{ fontFamily: EL_FONT.display, fontWeight: 200 }}>
          {CERT_COPY.titleTh}
        </p>
        <p
          className="mt-0.5 truncate text-[clamp(14px,4.6vw,28px)] leading-[1.35]"
          style={{ fontFamily: EL_FONT.display, fontWeight: 200, color: name ? EL.ink : "rgba(29,33,31,0.35)" }}
        >
          {name || "ชื่อของเรา"}
        </p>
        <span className="mt-[2%] block h-px w-full" style={{ backgroundColor: "rgba(29,33,31,0.25)" }} />
        <p className="mt-[3%] truncate text-[clamp(10px,2.6vw,13px)] leading-normal" style={{ fontFamily: EL_FONT.display }}>
          {[teamName ? teamLine(teamName) : null, words?.th].filter(Boolean).join(" · ")}
        </p>
      </div>
    </figure>
  );
}
